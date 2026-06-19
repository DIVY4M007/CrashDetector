import { useCallback, useRef } from 'react';

export function useToast() {
  const toastRef = useRef(null);
  const toast = useCallback(({ title, description, variant }) => {
    console.log(`[Toast] ${variant}: ${title} - ${description}`);
  }, []);
  return { toast };
}
