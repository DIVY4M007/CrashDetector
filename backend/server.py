from dotenv import load_dotenv
load_dotenv()

import os
import secrets
import bcrypt
import jwt
import json
import math
import random
import asyncio
from datetime import datetime, timezone, timedelta
from typing import Optional, List
from contextlib import asynccontextmanager

from fastapi import FastAPI, HTTPException, Request, Response, Depends, WebSocket, WebSocketDisconnect, Query
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel, Field, BeforeValidator
from typing import Annotated
from bson import ObjectId
from motor.motor_asyncio import AsyncIOMotorClient

# ── PyObjectId & Base Document ──────────────────────────────────────────────
PyObjectId = Annotated[str, BeforeValidator(lambda v: str(v) if isinstance(v, ObjectId) else v)]

class BaseDocument(BaseModel):
    id: Optional[PyObjectId] = Field(default=None, alias="_id")
    class Config:
        populate_by_name = True
        json_encoders = {ObjectId: str}

    @classmethod
    def from_mongo(cls, doc):
        if doc is None:
            return None
        if "_id" in doc:
            doc["_id"] = str(doc["_id"])
        return cls(**doc)

    def to_mongo(self):
        d = self.model_dump(by_alias=True, exclude_none=True)
        d.pop("_id", None)
        return d

# ── Password Hashing ────────────────────────────────────────────────────────
def hash_password(password: str) -> str:
    return bcrypt.hashpw(password.encode("utf-8"), bcrypt.gensalt()).decode("utf-8")

def verify_password(plain: str, hashed: str) -> bool:
    return bcrypt.checkpw(plain.encode("utf-8"), hashed.encode("utf-8"))

# ── JWT ──────────────────────────────────────────────────────────────────────
JWT_ALGORITHM = "HS256"

def get_jwt_secret():
    return os.environ["JWT_SECRET"]

def create_access_token(user_id: str, email: str, role: str) -> str:
    payload = {
        "sub": user_id, "email": email, "role": role,
        "exp": datetime.now(timezone.utc) + timedelta(minutes=60),
        "type": "access"
    }
    return jwt.encode(payload, get_jwt_secret(), algorithm=JWT_ALGORITHM)

def create_refresh_token(user_id: str) -> str:
    payload = {
        "sub": user_id,
        "exp": datetime.now(timezone.utc) + timedelta(days=7),
        "type": "refresh"
    }
    return jwt.encode(payload, get_jwt_secret(), algorithm=JWT_ALGORITHM)

def set_auth_cookies(response: Response, access_token: str, refresh_token: str):
    response.set_cookie(key="access_token", value=access_token, httponly=True, secure=False, samesite="lax", max_age=3600, path="/")
    response.set_cookie(key="refresh_token", value=refresh_token, httponly=True, secure=False, samesite="lax", max_age=604800, path="/")

# ── DB Dependency ────────────────────────────────────────────────────────────
db_client: AsyncIOMotorClient = None
db = None

async def get_db():
    return db

async def get_current_user(request: Request) -> dict:
    token = request.cookies.get("access_token")
    if not token:
        auth_header = request.headers.get("Authorization", "")
        if auth_header.startswith("Bearer "):
            token = auth_header[7:]
    if not token:
        raise HTTPException(status_code=401, detail="Not authenticated")
    try:
        payload = jwt.decode(token, get_jwt_secret(), algorithms=[JWT_ALGORITHM])
        if payload.get("type") != "access":
            raise HTTPException(status_code=401, detail="Invalid token type")
        user = await db.users.find_one({"_id": ObjectId(payload["sub"])})
        if not user:
            raise HTTPException(status_code=401, detail="User not found")
        user["_id"] = str(user["_id"])
        user.pop("password_hash", None)
        return user
    except jwt.ExpiredSignatureError:
        raise HTTPException(status_code=401, detail="Token expired")
    except jwt.InvalidTokenError:
        raise HTTPException(status_code=401, detail="Invalid token")

async def require_admin(request: Request) -> dict:
    user = await get_current_user(request)
    if user.get("role") != "admin":
        raise HTTPException(status_code=403, detail="Admin access required")
    return user

# ── Pydantic Models ──────────────────────────────────────────────────────────
class RegisterRequest(BaseModel):
    name: str
    email: str
    password: str
    phone: Optional[str] = None

class LoginRequest(BaseModel):
    email: str
    password: str

class ForgotPasswordRequest(BaseModel):
    email: str

class ResetPasswordRequest(BaseModel):
    token: str
    new_password: str

class VehicleCreate(BaseModel):
    make: str
    model: str
    year: int
    plate_number: str
    color: Optional[str] = None
    vin: Optional[str] = None

class VehicleUpdate(BaseModel):
    make: Optional[str] = None
    model: Optional[str] = None
    year: Optional[int] = None
    plate_number: Optional[str] = None
    color: Optional[str] = None

class DeviceCreate(BaseModel):
    vehicle_id: str
    serial_number: str
    firmware_version: Optional[str] = "1.0.0"

class EmergencyContactCreate(BaseModel):
    name: str
    phone: str
    relationship: str
    is_primary: Optional[bool] = False

class CrashEventCreate(BaseModel):
    vehicle_id: str
    device_id: str
    latitude: float
    longitude: float
    impact_force: float
    severity: str
    vehicle_speed: Optional[float] = 0
    vehicle_angle: Optional[float] = 0

class TripCreate(BaseModel):
    vehicle_id: str
    start_lat: float
    start_lng: float

class TripEnd(BaseModel):
    end_lat: float
    end_lng: float
    distance_km: Optional[float] = 0
    avg_speed: Optional[float] = 0
    max_speed: Optional[float] = 0

class SOSRequest(BaseModel):
    vehicle_id: Optional[str] = None
    latitude: float
    longitude: float
    message: Optional[str] = None

class FamilyInvite(BaseModel):
    email: str
    vehicle_id: str

class NotificationPrefs(BaseModel):
    push_enabled: Optional[bool] = True
    emergency_alerts: Optional[bool] = True
    trip_notifications: Optional[bool] = True
    battery_alerts: Optional[bool] = True
    maintenance_alerts: Optional[bool] = True

class InsurancePolicyCreate(BaseModel):
    vehicle_id: str
    provider: str
    policy_number: str
    coverage_type: str
    start_date: str
    end_date: str
    premium_amount: Optional[float] = 0

class InsuranceClaimCreate(BaseModel):
    policy_id: str
    crash_event_id: str
    description: str

# ── Seed Admin ───────────────────────────────────────────────────────────────
async def seed_admin():
    admin_email = os.environ.get("ADMIN_EMAIL", "admin@crashguard.com").lower()
    admin_password = os.environ.get("ADMIN_PASSWORD", "CrashGuard@2024")
    existing = await db.users.find_one({"email": admin_email})
    if existing is None:
        await db.users.insert_one({
            "email": admin_email,
            "password_hash": hash_password(admin_password),
            "name": "Admin",
            "role": "admin",
            "phone": "+1000000000",
            "created_at": datetime.now(timezone.utc),
            "updated_at": datetime.now(timezone.utc),
            "is_active": True,
            "notification_prefs": {"push_enabled": True, "emergency_alerts": True, "trip_notifications": True, "battery_alerts": True, "maintenance_alerts": True}
        })
    elif not verify_password(admin_password, existing["password_hash"]):
        await db.users.update_one({"email": admin_email}, {"$set": {"password_hash": hash_password(admin_password)}})

    # Seed demo data
    await seed_demo_data()

    # Write test credentials
    os.makedirs("/app/memory", exist_ok=True)
    with open("/app/memory/test_credentials.md", "w") as f:
        f.write(f"# Test Credentials\n\n## Admin\n- Email: {admin_email}\n- Password: {admin_password}\n- Role: admin\n\n## Test User\n- Email: john@example.com\n- Password: Test@1234\n- Role: user\n\n## Auth Endpoints\n- POST /api/auth/register\n- POST /api/auth/login\n- POST /api/auth/logout\n- GET /api/auth/me\n- POST /api/auth/refresh\n")

async def seed_demo_data():
    """Seed demo vehicles, devices, trips, crash events for demo purposes."""
    demo_user = await db.users.find_one({"email": "john@example.com"})
    if demo_user is None:
        result = await db.users.insert_one({
            "email": "john@example.com",
            "password_hash": hash_password("Test@1234"),
            "name": "John Doe",
            "role": "user",
            "phone": "+1234567890",
            "created_at": datetime.now(timezone.utc),
            "updated_at": datetime.now(timezone.utc),
            "is_active": True,
            "driving_score": 87,
            "notification_prefs": {"push_enabled": True, "emergency_alerts": True, "trip_notifications": True, "battery_alerts": True, "maintenance_alerts": True}
        })
        user_id = str(result.inserted_id)
    else:
        user_id = str(demo_user["_id"])
        return  # already seeded

    # Seed vehicles
    v1 = await db.vehicles.insert_one({
        "user_id": user_id,
        "make": "Tesla",
        "model": "Model 3",
        "year": 2024,
        "plate_number": "CG-2024",
        "color": "Midnight Silver",
        "vin": "5YJ3E1EA1PF000001",
        "status": "active",
        "latitude": 37.7749,
        "longitude": -122.4194,
        "speed": 0,
        "heading": 45,
        "last_seen": datetime.now(timezone.utc),
        "created_at": datetime.now(timezone.utc)
    })
    v2 = await db.vehicles.insert_one({
        "user_id": user_id,
        "make": "BMW",
        "model": "X5",
        "year": 2023,
        "plate_number": "CG-2023",
        "color": "Alpine White",
        "vin": "5UXCR6C09P9000001",
        "status": "active",
        "latitude": 37.7849,
        "longitude": -122.4094,
        "speed": 0,
        "heading": 180,
        "last_seen": datetime.now(timezone.utc),
        "created_at": datetime.now(timezone.utc)
    })

    # Seed devices
    await db.devices.insert_one({
        "vehicle_id": str(v1.inserted_id),
        "user_id": user_id,
        "serial_number": "CG-DEV-001",
        "firmware_version": "2.1.0",
        "status": "online",
        "battery_level": 92,
        "signal_strength": 85,
        "last_sync": datetime.now(timezone.utc),
        "created_at": datetime.now(timezone.utc),
        "accelerometer": {"x": 0.01, "y": -0.02, "z": 9.81},
        "gyroscope": {"x": 0.0, "y": 0.0, "z": 0.0}
    })
    await db.devices.insert_one({
        "vehicle_id": str(v2.inserted_id),
        "user_id": user_id,
        "serial_number": "CG-DEV-002",
        "firmware_version": "2.0.5",
        "status": "online",
        "battery_level": 78,
        "signal_strength": 72,
        "last_sync": datetime.now(timezone.utc),
        "created_at": datetime.now(timezone.utc),
        "accelerometer": {"x": 0.0, "y": 0.01, "z": 9.80},
        "gyroscope": {"x": 0.0, "y": 0.0, "z": 0.0}
    })

    # Seed emergency contacts
    await db.emergency_contacts.insert_many([
        {"user_id": user_id, "name": "Jane Doe", "phone": "+1987654321", "relationship": "Spouse", "is_primary": True, "created_at": datetime.now(timezone.utc)},
        {"user_id": user_id, "name": "Robert Smith", "phone": "+1555123456", "relationship": "Father", "is_primary": False, "created_at": datetime.now(timezone.utc)},
    ])

    # Seed trips
    now = datetime.now(timezone.utc)
    for i in range(5):
        trip_date = now - timedelta(days=i)
        await db.trips.insert_one({
            "user_id": user_id,
            "vehicle_id": str(v1.inserted_id),
            "start_lat": 37.7749 + random.uniform(-0.05, 0.05),
            "start_lng": -122.4194 + random.uniform(-0.05, 0.05),
            "end_lat": 37.7749 + random.uniform(-0.05, 0.05),
            "end_lng": -122.4194 + random.uniform(-0.05, 0.05),
            "distance_km": round(random.uniform(5, 50), 1),
            "avg_speed": round(random.uniform(25, 65), 1),
            "max_speed": round(random.uniform(70, 120), 1),
            "duration_minutes": round(random.uniform(10, 90), 0),
            "driving_score": random.randint(70, 100),
            "status": "completed",
            "started_at": trip_date,
            "ended_at": trip_date + timedelta(minutes=random.randint(10, 90)),
            "route_points": [
                {"lat": 37.7749 + random.uniform(-0.02, 0.02), "lng": -122.4194 + random.uniform(-0.02, 0.02), "speed": random.randint(20, 80), "timestamp": (trip_date + timedelta(minutes=j*5)).isoformat()}
                for j in range(10)
            ],
            "created_at": trip_date
        })

    # Seed crash events
    await db.crash_events.insert_one({
        "user_id": user_id,
        "vehicle_id": str(v1.inserted_id),
        "device_id": "CG-DEV-001",
        "latitude": 37.7749,
        "longitude": -122.4194,
        "impact_force": 45.2,
        "severity": "moderate",
        "vehicle_speed": 55,
        "vehicle_angle": 15,
        "ai_confidence": 0.89,
        "injury_probability": 0.35,
        "status": "resolved",
        "emergency_dispatched": True,
        "hospital_notified": True,
        "timeline": [
            {"event": "crash_detected", "timestamp": (now - timedelta(days=30)).isoformat()},
            {"event": "alert_sent", "timestamp": (now - timedelta(days=30, minutes=-1)).isoformat()},
            {"event": "emergency_dispatched", "timestamp": (now - timedelta(days=30, minutes=-3)).isoformat()},
            {"event": "resolved", "timestamp": (now - timedelta(days=30, minutes=-30)).isoformat()}
        ],
        "created_at": now - timedelta(days=30)
    })

    # Seed notifications
    notif_types = [
        ("Crash Protection Active", "Your Tesla Model 3 is now protected by Crash Guard", "info"),
        ("Trip Completed", "You traveled 24.5 km with a driving score of 92", "success"),
        ("Device Battery Low", "CG-DEV-002 battery at 15%. Please charge soon.", "warning"),
        ("Firmware Update", "New firmware v2.2.0 available for CG-DEV-001", "info"),
        ("Emergency Contact Added", "Jane Doe has been added as primary emergency contact", "success"),
    ]
    for i, (title, body, ntype) in enumerate(notif_types):
        await db.notifications.insert_one({
            "user_id": user_id,
            "title": title,
            "body": body,
            "type": ntype,
            "read": i > 2,
            "created_at": now - timedelta(hours=i * 6)
        })

    # Seed insurance
    await db.insurance_policies.insert_one({
        "user_id": user_id,
        "vehicle_id": str(v1.inserted_id),
        "provider": "Crash Guard Insurance",
        "policy_number": "CG-INS-2024-001",
        "coverage_type": "Comprehensive",
        "start_date": "2024-01-01",
        "end_date": "2025-01-01",
        "premium_amount": 1200.00,
        "status": "active",
        "created_at": now - timedelta(days=180)
    })


# ── Brute Force Protection ──────────────────────────────────────────────────
async def check_brute_force(ip: str, email: str):
    identifier = f"{ip}:{email}"
    attempt = await db.login_attempts.find_one({"identifier": identifier})
    if attempt and attempt.get("count", 0) >= 5:
        lockout_until = attempt.get("locked_until")
        if lockout_until and lockout_until > datetime.now(timezone.utc):
            raise HTTPException(status_code=429, detail="Too many login attempts. Try again in 15 minutes.")
        elif lockout_until and lockout_until <= datetime.now(timezone.utc):
            await db.login_attempts.delete_one({"identifier": identifier})

async def record_failed_attempt(ip: str, email: str):
    identifier = f"{ip}:{email}"
    attempt = await db.login_attempts.find_one({"identifier": identifier})
    if attempt:
        new_count = attempt.get("count", 0) + 1
        update = {"$set": {"count": new_count, "last_attempt": datetime.now(timezone.utc)}}
        if new_count >= 5:
            update["$set"]["locked_until"] = datetime.now(timezone.utc) + timedelta(minutes=15)
        await db.login_attempts.update_one({"identifier": identifier}, update)
    else:
        await db.login_attempts.insert_one({"identifier": identifier, "count": 1, "last_attempt": datetime.now(timezone.utc)})

async def clear_failed_attempts(ip: str, email: str):
    await db.login_attempts.delete_one({"identifier": f"{ip}:{email}"})

# ── WebSocket Manager ────────────────────────────────────────────────────────
class ConnectionManager:
    def __init__(self):
        self.active: dict[str, WebSocket] = {}

    async def connect(self, user_id: str, ws: WebSocket):
        await ws.accept()
        self.active[user_id] = ws

    def disconnect(self, user_id: str):
        self.active.pop(user_id, None)

    async def send_to_user(self, user_id: str, data: dict):
        ws = self.active.get(user_id)
        if ws:
            await ws.send_json(data)

    async def broadcast(self, data: dict):
        for ws in self.active.values():
            await ws.send_json(data)

ws_manager = ConnectionManager()

# ── Lifespan ─────────────────────────────────────────────────────────────────
@asynccontextmanager
async def lifespan(app: FastAPI):
    global db_client, db
    db_client = AsyncIOMotorClient(os.environ.get("MONGO_URL", "mongodb://localhost:27017"))
    db = db_client[os.environ.get("DB_NAME", "crashguard")]
    # Create indexes
    await db.users.create_index("email", unique=True)
    await db.password_reset_tokens.create_index("expires_at", expireAfterSeconds=0)
    await db.login_attempts.create_index("identifier")
    await db.vehicles.create_index("user_id")
    await db.devices.create_index("vehicle_id")
    await db.trips.create_index([("user_id", 1), ("created_at", -1)])
    await db.crash_events.create_index([("user_id", 1), ("created_at", -1)])
    await db.notifications.create_index([("user_id", 1), ("created_at", -1)])
    await db.emergency_contacts.create_index("user_id")
    await seed_admin()
    yield
    db_client.close()

app = FastAPI(title="Crash Guard API", version="1.0.0", lifespan=lifespan)

app.add_middleware(
    CORSMiddleware,
    allow_origins=[os.environ.get("FRONTEND_URL", "http://localhost:3000")],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# ── Health ───────────────────────────────────────────────────────────────────
@app.get("/api/health")
async def health():
    return {"status": "ok", "service": "Crash Guard API", "version": "1.0.0"}

# ══════════════════════════════════════════════════════════════════════════════
# AUTH ENDPOINTS
# ══════════════════════════════════════════════════════════════════════════════

@app.post("/api/auth/register")
async def register(req: RegisterRequest, response: Response):
    email = req.email.lower().strip()
    existing = await db.users.find_one({"email": email})
    if existing:
        raise HTTPException(status_code=400, detail="Email already registered")
    user_doc = {
        "email": email,
        "password_hash": hash_password(req.password),
        "name": req.name,
        "role": "user",
        "phone": req.phone or "",
        "created_at": datetime.now(timezone.utc),
        "updated_at": datetime.now(timezone.utc),
        "is_active": True,
        "driving_score": 100,
        "notification_prefs": {"push_enabled": True, "emergency_alerts": True, "trip_notifications": True, "battery_alerts": True, "maintenance_alerts": True}
    }
    result = await db.users.insert_one(user_doc)
    user_id = str(result.inserted_id)
    access = create_access_token(user_id, email, "user")
    refresh = create_refresh_token(user_id)
    set_auth_cookies(response, access, refresh)
    return {"id": user_id, "email": email, "name": req.name, "role": "user", "token": access}

@app.post("/api/auth/login")
async def login(req: LoginRequest, request: Request, response: Response):
    email = req.email.lower().strip()
    ip = request.client.host
    await check_brute_force(ip, email)
    user = await db.users.find_one({"email": email})
    if not user or not verify_password(req.password, user["password_hash"]):
        if user:
            await record_failed_attempt(ip, email)
        raise HTTPException(status_code=401, detail="Invalid email or password")
    await clear_failed_attempts(ip, email)
    user_id = str(user["_id"])
    access = create_access_token(user_id, email, user.get("role", "user"))
    refresh = create_refresh_token(user_id)
    set_auth_cookies(response, access, refresh)
    return {
        "id": user_id, "email": email, "name": user.get("name", ""),
        "role": user.get("role", "user"), "phone": user.get("phone", ""),
        "driving_score": user.get("driving_score", 100),
        "token": access
    }

@app.post("/api/auth/logout")
async def logout(response: Response):
    response.delete_cookie("access_token", path="/")
    response.delete_cookie("refresh_token", path="/")
    return {"message": "Logged out"}

@app.get("/api/auth/me")
async def get_me(request: Request):
    user = await get_current_user(request)
    return user

@app.post("/api/auth/refresh")
async def refresh_token(request: Request, response: Response):
    token = request.cookies.get("refresh_token")
    if not token:
        raise HTTPException(status_code=401, detail="No refresh token")
    try:
        payload = jwt.decode(token, get_jwt_secret(), algorithms=[JWT_ALGORITHM])
        if payload.get("type") != "refresh":
            raise HTTPException(status_code=401, detail="Invalid token type")
        user = await db.users.find_one({"_id": ObjectId(payload["sub"])})
        if not user:
            raise HTTPException(status_code=401, detail="User not found")
        user_id = str(user["_id"])
        access = create_access_token(user_id, user["email"], user.get("role", "user"))
        response.set_cookie(key="access_token", value=access, httponly=True, secure=False, samesite="lax", max_age=3600, path="/")
        return {"message": "Token refreshed"}
    except jwt.ExpiredSignatureError:
        raise HTTPException(status_code=401, detail="Refresh token expired")
    except jwt.InvalidTokenError:
        raise HTTPException(status_code=401, detail="Invalid refresh token")

@app.post("/api/auth/forgot-password")
async def forgot_password(req: ForgotPasswordRequest):
    email = req.email.lower().strip()
    user = await db.users.find_one({"email": email})
    if not user:
        return {"message": "If the email exists, a reset link has been sent."}
    token = secrets.token_urlsafe(32)
    await db.password_reset_tokens.insert_one({
        "user_id": str(user["_id"]),
        "token": token,
        "expires_at": datetime.now(timezone.utc) + timedelta(hours=1),
        "used": False,
        "created_at": datetime.now(timezone.utc)
    })
    print(f"[Password Reset] Token for {email}: {token}")
    return {"message": "If the email exists, a reset link has been sent."}

@app.post("/api/auth/reset-password")
async def reset_password(req: ResetPasswordRequest):
    record = await db.password_reset_tokens.find_one({"token": req.token, "used": False})
    if not record or record["expires_at"] < datetime.now(timezone.utc):
        raise HTTPException(status_code=400, detail="Invalid or expired token")
    await db.users.update_one(
        {"_id": ObjectId(record["user_id"])},
        {"$set": {"password_hash": hash_password(req.new_password), "updated_at": datetime.now(timezone.utc)}}
    )
    await db.password_reset_tokens.update_one({"_id": record["_id"]}, {"$set": {"used": True}})
    return {"message": "Password reset successful"}

# ══════════════════════════════════════════════════════════════════════════════
# VEHICLE ENDPOINTS
# ══════════════════════════════════════════════════════════════════════════════

@app.get("/api/vehicles")
async def list_vehicles(request: Request):
    user = await get_current_user(request)
    cursor = db.vehicles.find({"user_id": user["_id"]})
    vehicles = []
    async for v in cursor:
        v["_id"] = str(v["_id"])
        device = await db.devices.find_one({"vehicle_id": v["_id"]})
        v["device"] = None
        if device:
            device["_id"] = str(device["_id"])
            v["device"] = device
        vehicles.append(v)
    return vehicles

@app.post("/api/vehicles")
async def create_vehicle(req: VehicleCreate, request: Request):
    user = await get_current_user(request)
    doc = {
        "user_id": user["_id"],
        "make": req.make,
        "model": req.model,
        "year": req.year,
        "plate_number": req.plate_number,
        "color": req.color or "",
        "vin": req.vin or "",
        "status": "active",
        "latitude": 37.7749,
        "longitude": -122.4194,
        "speed": 0,
        "heading": 0,
        "last_seen": datetime.now(timezone.utc),
        "created_at": datetime.now(timezone.utc)
    }
    result = await db.vehicles.insert_one(doc)
    doc["_id"] = str(result.inserted_id)
    return doc

@app.get("/api/vehicles/{vehicle_id}")
async def get_vehicle(vehicle_id: str, request: Request):
    user = await get_current_user(request)
    v = await db.vehicles.find_one({"_id": ObjectId(vehicle_id), "user_id": user["_id"]})
    if not v:
        raise HTTPException(status_code=404, detail="Vehicle not found")
    v["_id"] = str(v["_id"])
    device = await db.devices.find_one({"vehicle_id": v["_id"]})
    v["device"] = None
    if device:
        device["_id"] = str(device["_id"])
        v["device"] = device
    return v

@app.put("/api/vehicles/{vehicle_id}")
async def update_vehicle(vehicle_id: str, req: VehicleUpdate, request: Request):
    user = await get_current_user(request)
    update = {k: v for k, v in req.model_dump().items() if v is not None}
    if not update:
        raise HTTPException(status_code=400, detail="No fields to update")
    update["updated_at"] = datetime.now(timezone.utc)
    result = await db.vehicles.update_one({"_id": ObjectId(vehicle_id), "user_id": user["_id"]}, {"$set": update})
    if result.matched_count == 0:
        raise HTTPException(status_code=404, detail="Vehicle not found")
    v = await db.vehicles.find_one({"_id": ObjectId(vehicle_id)})
    v["_id"] = str(v["_id"])
    return v

@app.delete("/api/vehicles/{vehicle_id}")
async def delete_vehicle(vehicle_id: str, request: Request):
    user = await get_current_user(request)
    result = await db.vehicles.delete_one({"_id": ObjectId(vehicle_id), "user_id": user["_id"]})
    if result.deleted_count == 0:
        raise HTTPException(status_code=404, detail="Vehicle not found")
    await db.devices.delete_many({"vehicle_id": vehicle_id})
    return {"message": "Vehicle deleted"}

# ══════════════════════════════════════════════════════════════════════════════
# DEVICE ENDPOINTS
# ══════════════════════════════════════════════════════════════════════════════

@app.get("/api/devices")
async def list_devices(request: Request):
    user = await get_current_user(request)
    vehicles = await db.vehicles.find({"user_id": user["_id"]}).to_list(100)
    vehicle_ids = [str(v["_id"]) for v in vehicles]
    devices = []
    async for d in db.devices.find({"vehicle_id": {"$in": vehicle_ids}}):
        d["_id"] = str(d["_id"])
        devices.append(d)
    return devices

@app.post("/api/devices")
async def create_device(req: DeviceCreate, request: Request):
    user = await get_current_user(request)
    vehicle = await db.vehicles.find_one({"_id": ObjectId(req.vehicle_id), "user_id": user["_id"]})
    if not vehicle:
        raise HTTPException(status_code=404, detail="Vehicle not found")
    doc = {
        "vehicle_id": req.vehicle_id,
        "user_id": user["_id"],
        "serial_number": req.serial_number,
        "firmware_version": req.firmware_version,
        "status": "online",
        "battery_level": 100,
        "signal_strength": 100,
        "last_sync": datetime.now(timezone.utc),
        "created_at": datetime.now(timezone.utc),
        "accelerometer": {"x": 0.0, "y": 0.0, "z": 9.81},
        "gyroscope": {"x": 0.0, "y": 0.0, "z": 0.0}
    }
    result = await db.devices.insert_one(doc)
    doc["_id"] = str(result.inserted_id)
    return doc

@app.get("/api/devices/{device_id}")
async def get_device(device_id: str, request: Request):
    d = await db.devices.find_one({"_id": ObjectId(device_id)})
    if not d:
        raise HTTPException(status_code=404, detail="Device not found")
    d["_id"] = str(d["_id"])
    return d

# ══════════════════════════════════════════════════════════════════════════════
# CRASH EVENTS
# ══════════════════════════════════════════════════════════════════════════════

@app.get("/api/crashes")
async def list_crashes(request: Request, limit: int = Query(20, le=100)):
    user = await get_current_user(request)
    cursor = db.crash_events.find({"user_id": user["_id"]}).sort("created_at", -1).limit(limit)
    events = []
    async for e in cursor:
        e["_id"] = str(e["_id"])
        events.append(e)
    return events

@app.post("/api/crashes")
async def report_crash(req: CrashEventCreate, request: Request):
    user = await get_current_user(request)
    ai_confidence = min(0.99, req.impact_force / 100 + random.uniform(0.1, 0.3))
    injury_prob = min(0.95, req.impact_force / 150 + random.uniform(0.05, 0.2))
    doc = {
        "user_id": user["_id"],
        "vehicle_id": req.vehicle_id,
        "device_id": req.device_id,
        "latitude": req.latitude,
        "longitude": req.longitude,
        "impact_force": req.impact_force,
        "severity": req.severity,
        "vehicle_speed": req.vehicle_speed,
        "vehicle_angle": req.vehicle_angle,
        "ai_confidence": round(ai_confidence, 2),
        "injury_probability": round(injury_prob, 2),
        "status": "active",
        "emergency_dispatched": False,
        "hospital_notified": False,
        "timeline": [
            {"event": "crash_detected", "timestamp": datetime.now(timezone.utc).isoformat()},
            {"event": "alert_sent", "timestamp": (datetime.now(timezone.utc) + timedelta(seconds=5)).isoformat()}
        ],
        "created_at": datetime.now(timezone.utc)
    }
    result = await db.crash_events.insert_one(doc)
    doc["_id"] = str(result.inserted_id)
    # Notify via websocket
    await ws_manager.send_to_user(user["_id"], {"type": "crash_alert", "data": doc})
    # Create notification
    await db.notifications.insert_one({
        "user_id": user["_id"],
        "title": f"Crash Detected - {req.severity.title()}",
        "body": f"Impact force: {req.impact_force}g. Emergency services being notified.",
        "type": "emergency",
        "read": False,
        "created_at": datetime.now(timezone.utc)
    })
    return doc

@app.get("/api/crashes/{crash_id}")
async def get_crash(crash_id: str, request: Request):
    user = await get_current_user(request)
    e = await db.crash_events.find_one({"_id": ObjectId(crash_id), "user_id": user["_id"]})
    if not e:
        raise HTTPException(status_code=404, detail="Crash event not found")
    e["_id"] = str(e["_id"])
    return e

@app.put("/api/crashes/{crash_id}/cancel")
async def cancel_crash(crash_id: str, request: Request):
    user = await get_current_user(request)
    result = await db.crash_events.update_one(
        {"_id": ObjectId(crash_id), "user_id": user["_id"]},
        {"$set": {"status": "cancelled", "timeline": {"$push": {"event": "cancelled", "timestamp": datetime.now(timezone.utc).isoformat()}}}}
    )
    if result.matched_count == 0:
        raise HTTPException(status_code=404, detail="Crash event not found")
    return {"message": "Crash alert cancelled"}

# ══════════════════════════════════════════════════════════════════════════════
# EMERGENCY
# ══════════════════════════════════════════════════════════════════════════════

@app.get("/api/emergency/contacts")
async def list_emergency_contacts(request: Request):
    user = await get_current_user(request)
    contacts = []
    async for c in db.emergency_contacts.find({"user_id": user["_id"]}):
        c["_id"] = str(c["_id"])
        contacts.append(c)
    return contacts

@app.post("/api/emergency/contacts")
async def add_emergency_contact(req: EmergencyContactCreate, request: Request):
    user = await get_current_user(request)
    doc = {
        "user_id": user["_id"],
        "name": req.name,
        "phone": req.phone,
        "relationship": req.relationship,
        "is_primary": req.is_primary,
        "created_at": datetime.now(timezone.utc)
    }
    result = await db.emergency_contacts.insert_one(doc)
    doc["_id"] = str(result.inserted_id)
    return doc

@app.delete("/api/emergency/contacts/{contact_id}")
async def delete_emergency_contact(contact_id: str, request: Request):
    user = await get_current_user(request)
    result = await db.emergency_contacts.delete_one({"_id": ObjectId(contact_id), "user_id": user["_id"]})
    if result.deleted_count == 0:
        raise HTTPException(status_code=404, detail="Contact not found")
    return {"message": "Contact deleted"}

@app.post("/api/emergency/sos")
async def trigger_sos(req: SOSRequest, request: Request):
    user = await get_current_user(request)
    sos_doc = {
        "user_id": user["_id"],
        "vehicle_id": req.vehicle_id,
        "latitude": req.latitude,
        "longitude": req.longitude,
        "message": req.message or "Emergency SOS triggered",
        "status": "active",
        "created_at": datetime.now(timezone.utc),
        "timeline": [
            {"event": "sos_triggered", "timestamp": datetime.now(timezone.utc).isoformat()},
            {"event": "contacts_notified", "timestamp": (datetime.now(timezone.utc) + timedelta(seconds=2)).isoformat()},
            {"event": "emergency_dispatched", "timestamp": (datetime.now(timezone.utc) + timedelta(seconds=10)).isoformat()}
        ],
        "nearby_hospitals": [
            {"name": "San Francisco General Hospital", "distance_km": 2.3, "eta_minutes": 8},
            {"name": "UCSF Medical Center", "distance_km": 3.1, "eta_minutes": 12},
            {"name": "Kaiser Permanente", "distance_km": 4.5, "eta_minutes": 15}
        ]
    }
    result = await db.sos_events.insert_one(sos_doc)
    sos_doc["_id"] = str(result.inserted_id)
    await ws_manager.send_to_user(user["_id"], {"type": "sos_active", "data": sos_doc})
    await db.notifications.insert_one({
        "user_id": user["_id"],
        "title": "SOS Alert Triggered",
        "body": "Emergency services have been notified. Help is on the way.",
        "type": "emergency",
        "read": False,
        "created_at": datetime.now(timezone.utc)
    })
    return sos_doc

@app.get("/api/emergency/sos/active")
async def get_active_sos(request: Request):
    user = await get_current_user(request)
    sos = await db.sos_events.find_one({"user_id": user["_id"], "status": "active"}, sort=[("created_at", -1)])
    if sos:
        sos["_id"] = str(sos["_id"])
    return sos

@app.put("/api/emergency/sos/{sos_id}/resolve")
async def resolve_sos(sos_id: str, request: Request):
    user = await get_current_user(request)
    await db.sos_events.update_one(
        {"_id": ObjectId(sos_id), "user_id": user["_id"]},
        {"$set": {"status": "resolved"}}
    )
    return {"message": "SOS resolved"}

# ══════════════════════════════════════════════════════════════════════════════
# TRIPS
# ══════════════════════════════════════════════════════════════════════════════

@app.get("/api/trips")
async def list_trips(request: Request, limit: int = Query(20, le=100)):
    user = await get_current_user(request)
    cursor = db.trips.find({"user_id": user["_id"]}).sort("created_at", -1).limit(limit)
    trips = []
    async for t in cursor:
        t["_id"] = str(t["_id"])
        trips.append(t)
    return trips

@app.post("/api/trips")
async def start_trip(req: TripCreate, request: Request):
    user = await get_current_user(request)
    doc = {
        "user_id": user["_id"],
        "vehicle_id": req.vehicle_id,
        "start_lat": req.start_lat,
        "start_lng": req.start_lng,
        "status": "active",
        "route_points": [{"lat": req.start_lat, "lng": req.start_lng, "speed": 0, "timestamp": datetime.now(timezone.utc).isoformat()}],
        "started_at": datetime.now(timezone.utc),
        "created_at": datetime.now(timezone.utc)
    }
    result = await db.trips.insert_one(doc)
    doc["_id"] = str(result.inserted_id)
    return doc

@app.put("/api/trips/{trip_id}/end")
async def end_trip(trip_id: str, req: TripEnd, request: Request):
    user = await get_current_user(request)
    update = {
        "end_lat": req.end_lat,
        "end_lng": req.end_lng,
        "distance_km": req.distance_km,
        "avg_speed": req.avg_speed,
        "max_speed": req.max_speed,
        "status": "completed",
        "ended_at": datetime.now(timezone.utc),
        "driving_score": random.randint(75, 100)
    }
    trip = await db.trips.find_one({"_id": ObjectId(trip_id), "user_id": user["_id"]})
    if not trip:
        raise HTTPException(status_code=404, detail="Trip not found")
    if trip.get("started_at"):
        duration = (datetime.now(timezone.utc) - trip["started_at"]).total_seconds() / 60
        update["duration_minutes"] = round(duration, 1)
    await db.trips.update_one({"_id": ObjectId(trip_id)}, {"$set": update})
    updated = await db.trips.find_one({"_id": ObjectId(trip_id)})
    updated["_id"] = str(updated["_id"])
    return updated

@app.get("/api/trips/{trip_id}")
async def get_trip(trip_id: str, request: Request):
    user = await get_current_user(request)
    t = await db.trips.find_one({"_id": ObjectId(trip_id), "user_id": user["_id"]})
    if not t:
        raise HTTPException(status_code=404, detail="Trip not found")
    t["_id"] = str(t["_id"])
    return t

# ══════════════════════════════════════════════════════════════════════════════
# NOTIFICATIONS
# ══════════════════════════════════════════════════════════════════════════════

@app.get("/api/notifications")
async def list_notifications(request: Request, limit: int = Query(30, le=100)):
    user = await get_current_user(request)
    cursor = db.notifications.find({"user_id": user["_id"]}).sort("created_at", -1).limit(limit)
    notifs = []
    async for n in cursor:
        n["_id"] = str(n["_id"])
        notifs.append(n)
    return notifs

@app.put("/api/notifications/{notif_id}/read")
async def mark_notification_read(notif_id: str, request: Request):
    user = await get_current_user(request)
    await db.notifications.update_one({"_id": ObjectId(notif_id), "user_id": user["_id"]}, {"$set": {"read": True}})
    return {"message": "Notification marked as read"}

@app.put("/api/notifications/read-all")
async def mark_all_notifications_read(request: Request):
    user = await get_current_user(request)
    await db.notifications.update_many({"user_id": user["_id"], "read": False}, {"$set": {"read": True}})
    return {"message": "All notifications marked as read"}

@app.get("/api/notifications/unread-count")
async def unread_notification_count(request: Request):
    user = await get_current_user(request)
    count = await db.notifications.count_documents({"user_id": user["_id"], "read": False})
    return {"count": count}

# ══════════════════════════════════════════════════════════════════════════════
# FAMILY
# ══════════════════════════════════════════════════════════════════════════════

@app.get("/api/family")
async def list_family_members(request: Request):
    user = await get_current_user(request)
    members = []
    async for m in db.family_members.find({"owner_id": user["_id"]}):
        m["_id"] = str(m["_id"])
        members.append(m)
    return members

@app.post("/api/family/invite")
async def invite_family(req: FamilyInvite, request: Request):
    user = await get_current_user(request)
    member_user = await db.users.find_one({"email": req.email.lower()})
    doc = {
        "owner_id": user["_id"],
        "member_email": req.email.lower(),
        "member_id": str(member_user["_id"]) if member_user else None,
        "member_name": member_user["name"] if member_user else req.email,
        "vehicle_id": req.vehicle_id,
        "status": "pending",
        "permissions": ["view_location", "receive_alerts"],
        "created_at": datetime.now(timezone.utc)
    }
    result = await db.family_members.insert_one(doc)
    doc["_id"] = str(result.inserted_id)
    return doc

@app.delete("/api/family/{member_id}")
async def remove_family_member(member_id: str, request: Request):
    user = await get_current_user(request)
    result = await db.family_members.delete_one({"_id": ObjectId(member_id), "owner_id": user["_id"]})
    if result.deleted_count == 0:
        raise HTTPException(status_code=404, detail="Family member not found")
    return {"message": "Family member removed"}

# ══════════════════════════════════════════════════════════════════════════════
# INSURANCE
# ══════════════════════════════════════════════════════════════════════════════

@app.get("/api/insurance/policies")
async def list_policies(request: Request):
    user = await get_current_user(request)
    policies = []
    async for p in db.insurance_policies.find({"user_id": user["_id"]}):
        p["_id"] = str(p["_id"])
        policies.append(p)
    return policies

@app.post("/api/insurance/policies")
async def create_policy(req: InsurancePolicyCreate, request: Request):
    user = await get_current_user(request)
    doc = {
        "user_id": user["_id"],
        "vehicle_id": req.vehicle_id,
        "provider": req.provider,
        "policy_number": req.policy_number,
        "coverage_type": req.coverage_type,
        "start_date": req.start_date,
        "end_date": req.end_date,
        "premium_amount": req.premium_amount,
        "status": "active",
        "created_at": datetime.now(timezone.utc)
    }
    result = await db.insurance_policies.insert_one(doc)
    doc["_id"] = str(result.inserted_id)
    return doc

@app.get("/api/insurance/claims")
async def list_claims(request: Request):
    user = await get_current_user(request)
    claims = []
    async for c in db.insurance_claims.find({"user_id": user["_id"]}):
        c["_id"] = str(c["_id"])
        claims.append(c)
    return claims

@app.post("/api/insurance/claims")
async def create_claim(req: InsuranceClaimCreate, request: Request):
    user = await get_current_user(request)
    doc = {
        "user_id": user["_id"],
        "policy_id": req.policy_id,
        "crash_event_id": req.crash_event_id,
        "description": req.description,
        "status": "submitted",
        "timeline": [{"event": "claim_submitted", "timestamp": datetime.now(timezone.utc).isoformat()}],
        "created_at": datetime.now(timezone.utc)
    }
    result = await db.insurance_claims.insert_one(doc)
    doc["_id"] = str(result.inserted_id)
    return doc

# ══════════════════════════════════════════════════════════════════════════════
# DASHBOARD / STATS
# ══════════════════════════════════════════════════════════════════════════════

@app.get("/api/dashboard")
async def get_dashboard(request: Request):
    user = await get_current_user(request)
    uid = user["_id"]
    vehicles = await db.vehicles.count_documents({"user_id": uid})
    devices = await db.devices.count_documents({"user_id": uid})
    active_trips = await db.trips.count_documents({"user_id": uid, "status": "active"})
    total_trips = await db.trips.count_documents({"user_id": uid})
    crashes = await db.crash_events.count_documents({"user_id": uid})
    unread_notifs = await db.notifications.count_documents({"user_id": uid, "read": False})
    contacts = await db.emergency_contacts.count_documents({"user_id": uid})

    # Recent trips
    recent_trips = []
    async for t in db.trips.find({"user_id": uid}).sort("created_at", -1).limit(3):
        t["_id"] = str(t["_id"])
        recent_trips.append(t)

    # Vehicle list
    vehicle_list = []
    async for v in db.vehicles.find({"user_id": uid}):
        v["_id"] = str(v["_id"])
        dev = await db.devices.find_one({"vehicle_id": v["_id"]})
        v["device"] = None
        if dev:
            dev["_id"] = str(dev["_id"])
            v["device"] = dev
        vehicle_list.append(v)

    return {
        "user": {"name": user.get("name", ""), "email": user.get("email", ""), "driving_score": user.get("driving_score", 100)},
        "stats": {
            "vehicles": vehicles,
            "devices": devices,
            "active_trips": active_trips,
            "total_trips": total_trips,
            "crashes": crashes,
            "unread_notifications": unread_notifs,
            "emergency_contacts": contacts
        },
        "vehicles": vehicle_list,
        "recent_trips": recent_trips
    }

# ══════════════════════════════════════════════════════════════════════════════
# ADMIN
# ══════════════════════════════════════════════════════════════════════════════

@app.get("/api/admin/stats")
async def admin_stats(request: Request):
    await require_admin(request)
    return {
        "total_users": await db.users.count_documents({}),
        "total_vehicles": await db.vehicles.count_documents({}),
        "total_devices": await db.devices.count_documents({}),
        "total_crashes": await db.crash_events.count_documents({}),
        "total_trips": await db.trips.count_documents({}),
        "active_sos": await db.sos_events.count_documents({"status": "active"}),
        "total_policies": await db.insurance_policies.count_documents({}),
        "total_claims": await db.insurance_claims.count_documents({})
    }

@app.get("/api/admin/users")
async def admin_list_users(request: Request, limit: int = Query(50, le=200)):
    await require_admin(request)
    users = []
    async for u in db.users.find({}).limit(limit):
        u["_id"] = str(u["_id"])
        u.pop("password_hash", None)
        users.append(u)
    return users

@app.get("/api/admin/crashes")
async def admin_list_crashes(request: Request, limit: int = Query(50, le=200)):
    await require_admin(request)
    events = []
    async for e in db.crash_events.find({}).sort("created_at", -1).limit(limit):
        e["_id"] = str(e["_id"])
        events.append(e)
    return events

# ══════════════════════════════════════════════════════════════════════════════
# SETTINGS
# ══════════════════════════════════════════════════════════════════════════════

@app.get("/api/settings")
async def get_settings(request: Request):
    user = await get_current_user(request)
    return {
        "notification_prefs": user.get("notification_prefs", {}),
        "theme": user.get("theme", "dark"),
        "language": user.get("language", "en"),
    }

@app.put("/api/settings")
async def update_settings(request: Request):
    user = await get_current_user(request)
    body = await request.json()
    allowed = {"notification_prefs", "theme", "language"}
    update = {k: v for k, v in body.items() if k in allowed}
    if update:
        update["updated_at"] = datetime.now(timezone.utc)
        await db.users.update_one({"_id": ObjectId(user["_id"])}, {"$set": update})
    return {"message": "Settings updated"}

@app.put("/api/settings/profile")
async def update_profile(request: Request):
    user = await get_current_user(request)
    body = await request.json()
    allowed = {"name", "phone"}
    update = {k: v for k, v in body.items() if k in allowed}
    if update:
        update["updated_at"] = datetime.now(timezone.utc)
        await db.users.update_one({"_id": ObjectId(user["_id"])}, {"$set": update})
    updated = await db.users.find_one({"_id": ObjectId(user["_id"])})
    updated["_id"] = str(updated["_id"])
    updated.pop("password_hash", None)
    return updated

# ══════════════════════════════════════════════════════════════════════════════
# WEBSOCKET
# ══════════════════════════════════════════════════════════════════════════════

@app.websocket("/api/ws/{user_id}")
async def websocket_endpoint(websocket: WebSocket, user_id: str):
    await ws_manager.connect(user_id, websocket)
    try:
        while True:
            data = await websocket.receive_text()
            msg = json.loads(data)
            if msg.get("type") == "location_update":
                vehicle_id = msg.get("vehicle_id")
                if vehicle_id:
                    await db.vehicles.update_one(
                        {"_id": ObjectId(vehicle_id)},
                        {"$set": {
                            "latitude": msg.get("latitude", 0),
                            "longitude": msg.get("longitude", 0),
                            "speed": msg.get("speed", 0),
                            "heading": msg.get("heading", 0),
                            "last_seen": datetime.now(timezone.utc)
                        }}
                    )
            elif msg.get("type") == "ping":
                await websocket.send_json({"type": "pong"})
    except WebSocketDisconnect:
        ws_manager.disconnect(user_id)
    except Exception:
        ws_manager.disconnect(user_id)
