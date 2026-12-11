
import { initializeApp } from "https://www.gstatic.com/firebasejs/12.6.0/firebase-app.js";
import { getAuth } from "https://www.gstatic.com/firebasejs/12.6.0/firebase-auth.js";
import { getFirestore } from "https://www.gstatic.com/firebasejs/12.6.0/firebase-firestore.js";

const firebaseConfig = {
  apiKey: "AIzaSyDNvGic45-BYjtMbLCldwytizHi6wvKUWg",
  authDomain: "nursing-student-portal.firebaseapp.com",
  projectId: "nursing-student-portal",
  storageBucket: "nursing-student-portal.firebasestorage.app",
  messagingSenderId: "491554777669",
  appId: "1:491554777669:web:dffd23ea42d732b29a512c",
  measurementId: "G-DRZJKG3572"
};

const app = initializeApp(firebaseConfig);

export const auth = getAuth(app);
export const db = getFirestore(app);
