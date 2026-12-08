import { createContext, useContext, useEffect, useState } from 'react';
import { onAuthStateChanged, signOut } from 'firebase/auth';
import { auth } from '../firebase/config';
import api from '../api';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [firebaseUser, setFirebaseUser] = useState(null);
  const [customer, setCustomer]         = useState(null);
  const [loading, setLoading]           = useState(true);

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (user) => {
      setFirebaseUser(user);

      if (user) {
        try {
          // Verify the Firebase token with our backend and get/create the Customer record
          const { data } = await api.post('/api/customer/auth/verify');
          setCustomer(data.customer);
        } catch (err) {
          // Backend may be down or Firebase not configured — still allow the user in
          // (they just won't have a Customer record yet)
          console.warn('auth/verify failed:', err.response?.data?.message || err.message);
          setCustomer(null);
        }
      } else {
        setCustomer(null);
      }

      setLoading(false);
    });

    return () => unsubscribe();
  }, []);

  const logout = async () => {
    await signOut(auth);
    // onAuthStateChanged will clear firebaseUser + customer
  };

  return (
    <AuthContext.Provider value={{ firebaseUser, customer, setCustomer, loading, logout }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used within <AuthProvider>');
  return ctx;
}
