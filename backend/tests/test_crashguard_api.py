"""
Crash Guard API Backend Tests
Tests all API endpoints for the Vehicle Emergency Response System
"""
import pytest
import requests
import os
import time

BASE_URL = os.environ.get('REACT_APP_BACKEND_URL', 'https://155f6193-6b4f-4fa5-960a-af0f826ef844.preview.emergentagent.com').rstrip('/')

# Test credentials from test_credentials.md
TEST_USER_EMAIL = "john@example.com"
TEST_USER_PASSWORD = "Test@1234"
ADMIN_EMAIL = "admin@crashguard.com"
ADMIN_PASSWORD = "CrashGuard@2024"


class TestHealthEndpoint:
    """Health check endpoint tests"""
    
    def test_health_check(self):
        """Test API health endpoint"""
        response = requests.get(f"{BASE_URL}/api/health")
        assert response.status_code == 200
        data = response.json()
        assert data["status"] == "ok"
        assert data["service"] == "Crash Guard API"
        print("✓ Health check passed")


class TestAuthEndpoints:
    """Authentication endpoint tests"""
    
    def test_login_demo_user(self):
        """Test login with demo user credentials"""
        session = requests.Session()
        response = session.post(f"{BASE_URL}/api/auth/login", json={
            "email": TEST_USER_EMAIL,
            "password": TEST_USER_PASSWORD
        })
        assert response.status_code == 200, f"Login failed: {response.text}"
        data = response.json()
        assert "id" in data
        assert data["email"] == TEST_USER_EMAIL
        assert data["name"] == "John Doe"
        assert data["role"] == "user"
        assert "token" in data
        print(f"✓ Demo user login successful: {data['name']}")
        return session
    
    def test_login_admin_user(self):
        """Test login with admin credentials"""
        session = requests.Session()
        response = session.post(f"{BASE_URL}/api/auth/login", json={
            "email": ADMIN_EMAIL,
            "password": ADMIN_PASSWORD
        })
        assert response.status_code == 200, f"Admin login failed: {response.text}"
        data = response.json()
        assert data["email"] == ADMIN_EMAIL
        assert data["role"] == "admin"
        print(f"✓ Admin login successful: {data['name']}")
        return session
    
    def test_login_invalid_credentials(self):
        """Test login with invalid credentials"""
        response = requests.post(f"{BASE_URL}/api/auth/login", json={
            "email": "invalid@example.com",
            "password": "wrongpassword"
        })
        assert response.status_code == 401
        print("✓ Invalid credentials rejected correctly")
    
    def test_register_new_user(self):
        """Test user registration"""
        unique_email = f"test_user_{int(time.time())}@example.com"
        response = requests.post(f"{BASE_URL}/api/auth/register", json={
            "name": "Test User",
            "email": unique_email,
            "password": "TestPass123",
            "phone": "+1555000000"
        })
        assert response.status_code == 200, f"Registration failed: {response.text}"
        data = response.json()
        assert data["email"] == unique_email
        assert data["name"] == "Test User"
        assert data["role"] == "user"
        print(f"✓ User registration successful: {unique_email}")
    
    def test_register_duplicate_email(self):
        """Test registration with existing email"""
        response = requests.post(f"{BASE_URL}/api/auth/register", json={
            "name": "Duplicate User",
            "email": TEST_USER_EMAIL,
            "password": "TestPass123"
        })
        assert response.status_code == 400
        print("✓ Duplicate email registration rejected correctly")
    
    def test_get_current_user(self):
        """Test getting current user info"""
        session = requests.Session()
        session.post(f"{BASE_URL}/api/auth/login", json={
            "email": TEST_USER_EMAIL,
            "password": TEST_USER_PASSWORD
        })
        response = session.get(f"{BASE_URL}/api/auth/me")
        assert response.status_code == 200
        data = response.json()
        assert data["email"] == TEST_USER_EMAIL
        print(f"✓ Get current user successful: {data['email']}")
    
    def test_logout(self):
        """Test logout functionality"""
        session = requests.Session()
        session.post(f"{BASE_URL}/api/auth/login", json={
            "email": TEST_USER_EMAIL,
            "password": TEST_USER_PASSWORD
        })
        response = session.post(f"{BASE_URL}/api/auth/logout")
        assert response.status_code == 200
        data = response.json()
        assert data["message"] == "Logged out"
        print("✓ Logout successful")


class TestVehicleEndpoints:
    """Vehicle CRUD endpoint tests"""
    
    @pytest.fixture
    def auth_session(self):
        """Create authenticated session"""
        session = requests.Session()
        session.post(f"{BASE_URL}/api/auth/login", json={
            "email": TEST_USER_EMAIL,
            "password": TEST_USER_PASSWORD
        })
        return session
    
    def test_list_vehicles(self, auth_session):
        """Test listing vehicles"""
        response = auth_session.get(f"{BASE_URL}/api/vehicles")
        assert response.status_code == 200
        data = response.json()
        assert isinstance(data, list)
        assert len(data) >= 2  # Demo data has 2 vehicles
        print(f"✓ List vehicles successful: {len(data)} vehicles")
    
    def test_create_vehicle(self, auth_session):
        """Test creating a new vehicle"""
        response = auth_session.post(f"{BASE_URL}/api/vehicles", json={
            "make": "TEST_Honda",
            "model": "Civic",
            "year": 2024,
            "plate_number": f"TEST-{int(time.time()) % 10000}",
            "color": "Blue",
            "vin": "TEST123456789"
        })
        assert response.status_code == 200, f"Create vehicle failed: {response.text}"
        data = response.json()
        assert data["make"] == "TEST_Honda"
        assert data["model"] == "Civic"
        assert "_id" in data
        print(f"✓ Create vehicle successful: {data['make']} {data['model']}")
        return data["_id"]
    
    def test_get_vehicle(self, auth_session):
        """Test getting a specific vehicle"""
        # First get list to find a vehicle ID
        list_response = auth_session.get(f"{BASE_URL}/api/vehicles")
        vehicles = list_response.json()
        if vehicles:
            vehicle_id = vehicles[0]["_id"]
            response = auth_session.get(f"{BASE_URL}/api/vehicles/{vehicle_id}")
            assert response.status_code == 200
            data = response.json()
            assert data["_id"] == vehicle_id
            print(f"✓ Get vehicle successful: {data['make']} {data['model']}")
    
    def test_update_vehicle(self, auth_session):
        """Test updating a vehicle"""
        # Create a test vehicle first
        create_response = auth_session.post(f"{BASE_URL}/api/vehicles", json={
            "make": "TEST_Update",
            "model": "Before",
            "year": 2023,
            "plate_number": f"UPD-{int(time.time()) % 10000}"
        })
        vehicle_id = create_response.json()["_id"]
        
        # Update it
        response = auth_session.put(f"{BASE_URL}/api/vehicles/{vehicle_id}", json={
            "model": "After",
            "color": "Red"
        })
        assert response.status_code == 200
        data = response.json()
        assert data["model"] == "After"
        assert data["color"] == "Red"
        print(f"✓ Update vehicle successful")
        
        # Cleanup
        auth_session.delete(f"{BASE_URL}/api/vehicles/{vehicle_id}")
    
    def test_delete_vehicle(self, auth_session):
        """Test deleting a vehicle"""
        # Create a test vehicle first
        create_response = auth_session.post(f"{BASE_URL}/api/vehicles", json={
            "make": "TEST_Delete",
            "model": "ToDelete",
            "year": 2023,
            "plate_number": f"DEL-{int(time.time()) % 10000}"
        })
        vehicle_id = create_response.json()["_id"]
        
        # Delete it
        response = auth_session.delete(f"{BASE_URL}/api/vehicles/{vehicle_id}")
        assert response.status_code == 200
        
        # Verify deletion
        get_response = auth_session.get(f"{BASE_URL}/api/vehicles/{vehicle_id}")
        assert get_response.status_code == 404
        print(f"✓ Delete vehicle successful")


class TestDeviceEndpoints:
    """Device endpoint tests"""
    
    @pytest.fixture
    def auth_session(self):
        session = requests.Session()
        session.post(f"{BASE_URL}/api/auth/login", json={
            "email": TEST_USER_EMAIL,
            "password": TEST_USER_PASSWORD
        })
        return session
    
    def test_list_devices(self, auth_session):
        """Test listing devices"""
        response = auth_session.get(f"{BASE_URL}/api/devices")
        assert response.status_code == 200
        data = response.json()
        assert isinstance(data, list)
        assert len(data) >= 2  # Demo data has 2 devices
        # Verify device structure
        if data:
            device = data[0]
            assert "serial_number" in device
            assert "battery_level" in device
            assert "signal_strength" in device
        print(f"✓ List devices successful: {len(data)} devices")


class TestTripEndpoints:
    """Trip endpoint tests"""
    
    @pytest.fixture
    def auth_session(self):
        session = requests.Session()
        session.post(f"{BASE_URL}/api/auth/login", json={
            "email": TEST_USER_EMAIL,
            "password": TEST_USER_PASSWORD
        })
        return session
    
    def test_list_trips(self, auth_session):
        """Test listing trips"""
        response = auth_session.get(f"{BASE_URL}/api/trips")
        assert response.status_code == 200
        data = response.json()
        assert isinstance(data, list)
        assert len(data) >= 5  # Demo data has 5 trips
        # Verify trip structure
        if data:
            trip = data[0]
            assert "distance_km" in trip
            assert "driving_score" in trip
        print(f"✓ List trips successful: {len(data)} trips")


class TestCrashEndpoints:
    """Crash event endpoint tests"""
    
    @pytest.fixture
    def auth_session(self):
        session = requests.Session()
        session.post(f"{BASE_URL}/api/auth/login", json={
            "email": TEST_USER_EMAIL,
            "password": TEST_USER_PASSWORD
        })
        return session
    
    def test_list_crashes(self, auth_session):
        """Test listing crash events"""
        response = auth_session.get(f"{BASE_URL}/api/crashes")
        assert response.status_code == 200
        data = response.json()
        assert isinstance(data, list)
        assert len(data) >= 1  # Demo data has 1 crash
        # Verify crash structure
        if data:
            crash = data[0]
            assert "impact_force" in crash
            assert "severity" in crash
            assert "ai_confidence" in crash
        print(f"✓ List crashes successful: {len(data)} crashes")


class TestEmergencyEndpoints:
    """Emergency endpoint tests"""
    
    @pytest.fixture
    def auth_session(self):
        session = requests.Session()
        session.post(f"{BASE_URL}/api/auth/login", json={
            "email": TEST_USER_EMAIL,
            "password": TEST_USER_PASSWORD
        })
        return session
    
    def test_list_emergency_contacts(self, auth_session):
        """Test listing emergency contacts"""
        response = auth_session.get(f"{BASE_URL}/api/emergency/contacts")
        assert response.status_code == 200
        data = response.json()
        assert isinstance(data, list)
        assert len(data) >= 2  # Demo data has 2 contacts
        print(f"✓ List emergency contacts successful: {len(data)} contacts")
    
    def test_add_emergency_contact(self, auth_session):
        """Test adding emergency contact"""
        response = auth_session.post(f"{BASE_URL}/api/emergency/contacts", json={
            "name": "TEST_Contact",
            "phone": "+1555999888",
            "relationship": "Friend",
            "is_primary": False
        })
        assert response.status_code == 200
        data = response.json()
        assert data["name"] == "TEST_Contact"
        assert "_id" in data
        print(f"✓ Add emergency contact successful")
        
        # Cleanup
        auth_session.delete(f"{BASE_URL}/api/emergency/contacts/{data['_id']}")
    
    def test_delete_emergency_contact(self, auth_session):
        """Test deleting emergency contact"""
        # Create first
        create_response = auth_session.post(f"{BASE_URL}/api/emergency/contacts", json={
            "name": "TEST_ToDelete",
            "phone": "+1555111222",
            "relationship": "Other"
        })
        contact_id = create_response.json()["_id"]
        
        # Delete
        response = auth_session.delete(f"{BASE_URL}/api/emergency/contacts/{contact_id}")
        assert response.status_code == 200
        print(f"✓ Delete emergency contact successful")


class TestNotificationEndpoints:
    """Notification endpoint tests"""
    
    @pytest.fixture
    def auth_session(self):
        session = requests.Session()
        session.post(f"{BASE_URL}/api/auth/login", json={
            "email": TEST_USER_EMAIL,
            "password": TEST_USER_PASSWORD
        })
        return session
    
    def test_list_notifications(self, auth_session):
        """Test listing notifications"""
        response = auth_session.get(f"{BASE_URL}/api/notifications")
        assert response.status_code == 200
        data = response.json()
        assert isinstance(data, list)
        assert len(data) >= 5  # Demo data has 5 notifications
        print(f"✓ List notifications successful: {len(data)} notifications")
    
    def test_unread_count(self, auth_session):
        """Test getting unread notification count"""
        response = auth_session.get(f"{BASE_URL}/api/notifications/unread-count")
        assert response.status_code == 200
        data = response.json()
        assert "count" in data
        print(f"✓ Unread count successful: {data['count']} unread")


class TestFamilyEndpoints:
    """Family monitoring endpoint tests"""
    
    @pytest.fixture
    def auth_session(self):
        session = requests.Session()
        session.post(f"{BASE_URL}/api/auth/login", json={
            "email": TEST_USER_EMAIL,
            "password": TEST_USER_PASSWORD
        })
        return session
    
    def test_list_family_members(self, auth_session):
        """Test listing family members"""
        response = auth_session.get(f"{BASE_URL}/api/family")
        assert response.status_code == 200
        data = response.json()
        assert isinstance(data, list)
        print(f"✓ List family members successful: {len(data)} members")


class TestInsuranceEndpoints:
    """Insurance endpoint tests"""
    
    @pytest.fixture
    def auth_session(self):
        session = requests.Session()
        session.post(f"{BASE_URL}/api/auth/login", json={
            "email": TEST_USER_EMAIL,
            "password": TEST_USER_PASSWORD
        })
        return session
    
    def test_list_policies(self, auth_session):
        """Test listing insurance policies"""
        response = auth_session.get(f"{BASE_URL}/api/insurance/policies")
        assert response.status_code == 200
        data = response.json()
        assert isinstance(data, list)
        assert len(data) >= 1  # Demo data has 1 policy
        print(f"✓ List policies successful: {len(data)} policies")
    
    def test_list_claims(self, auth_session):
        """Test listing insurance claims"""
        response = auth_session.get(f"{BASE_URL}/api/insurance/claims")
        assert response.status_code == 200
        data = response.json()
        assert isinstance(data, list)
        print(f"✓ List claims successful: {len(data)} claims")


class TestDashboardEndpoint:
    """Dashboard endpoint tests"""
    
    @pytest.fixture
    def auth_session(self):
        session = requests.Session()
        session.post(f"{BASE_URL}/api/auth/login", json={
            "email": TEST_USER_EMAIL,
            "password": TEST_USER_PASSWORD
        })
        return session
    
    def test_get_dashboard(self, auth_session):
        """Test getting dashboard data"""
        response = auth_session.get(f"{BASE_URL}/api/dashboard")
        assert response.status_code == 200
        data = response.json()
        assert "user" in data
        assert "stats" in data
        assert "vehicles" in data
        assert "recent_trips" in data
        assert data["user"]["name"] == "John Doe"
        assert data["stats"]["vehicles"] >= 2
        print(f"✓ Dashboard data successful: {data['stats']['vehicles']} vehicles, {data['stats']['total_trips']} trips")


class TestSettingsEndpoints:
    """Settings endpoint tests"""
    
    @pytest.fixture
    def auth_session(self):
        session = requests.Session()
        session.post(f"{BASE_URL}/api/auth/login", json={
            "email": TEST_USER_EMAIL,
            "password": TEST_USER_PASSWORD
        })
        return session
    
    def test_get_settings(self, auth_session):
        """Test getting user settings"""
        response = auth_session.get(f"{BASE_URL}/api/settings")
        assert response.status_code == 200
        data = response.json()
        assert "notification_prefs" in data
        print(f"✓ Get settings successful")
    
    def test_update_profile(self, auth_session):
        """Test updating user profile"""
        response = auth_session.put(f"{BASE_URL}/api/settings/profile", json={
            "name": "John Doe",
            "phone": "+1234567890"
        })
        assert response.status_code == 200
        data = response.json()
        assert data["name"] == "John Doe"
        print(f"✓ Update profile successful")


class TestAdminEndpoints:
    """Admin endpoint tests"""
    
    @pytest.fixture
    def admin_session(self):
        session = requests.Session()
        session.post(f"{BASE_URL}/api/auth/login", json={
            "email": ADMIN_EMAIL,
            "password": ADMIN_PASSWORD
        })
        return session
    
    def test_admin_stats(self, admin_session):
        """Test admin stats endpoint"""
        response = admin_session.get(f"{BASE_URL}/api/admin/stats")
        assert response.status_code == 200
        data = response.json()
        assert "total_users" in data
        assert "total_vehicles" in data
        assert "total_crashes" in data
        print(f"✓ Admin stats successful: {data['total_users']} users, {data['total_vehicles']} vehicles")
    
    def test_admin_users_list(self, admin_session):
        """Test admin users list endpoint"""
        response = admin_session.get(f"{BASE_URL}/api/admin/users")
        assert response.status_code == 200
        data = response.json()
        assert isinstance(data, list)
        assert len(data) >= 2  # At least admin and demo user
        print(f"✓ Admin users list successful: {len(data)} users")


if __name__ == "__main__":
    pytest.main([__file__, "-v", "--tb=short"])
