
import { initializeApp } from "https://www.gstatic.com/firebasejs/10.8.0/firebase-app.js";
import { getAuth } from "https://www.gstatic.com/firebasejs/10.8.0/firebase-auth.js";
import { getFirestore } from "https://www.gstatic.com/firebasejs/10.8.0/firebase-firestore.js";
import { getStorage } from "https://www.gstatic.com/firebasejs/10.8.0/firebase-storage.js";

const firebaseConfig = {
  apiKey: "AIzaSyCJIEM6SoXGDBSvBnC5a5q5z8cGlGNcaE0",
  authDomain: "patientwallets.firebaseapp.com",
  projectId: "patientwallets",
  storageBucket: "patientwallets.firebasestorage.app",
  messagingSenderId: "193964776240",
  appId: "1:193964776240:web:7b48be433e03e98a9106f5",
  measurementId: "G-4H42WVZGC7"
};

const app = initializeApp(firebaseConfig);
export const auth = getAuth(app);
export const db = getFirestore(app);
export const storage = getStorage(app);
