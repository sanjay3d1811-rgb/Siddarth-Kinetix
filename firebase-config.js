import { initializeApp } from "https://www.gstatic.com/firebasejs/13.5.1/firebase-app.js";
import { getAuth } from "https://www.gstatic.com/firebasejs/13.5.1/firebase-auth.js";
import { getFirestore } from "https://www.gstatic.com/firebasejs/13.5.1/firebase-firestore.js";

const firebaseConfig = {
  apiKey: "AIzaSyAsq7v4k7FQoVmoUS1TcKd_4TkfKiB3TXI",
  authDomain: "siddarth-kinetix.firebaseapp.com",
  projectId: "siddarth-kinetix",
  storageBucket: "siddarth-kinetix.firebasestorage.app",
  messagingSenderId: "4658307330",
  appId: "1:4658307330:web:aa70b26b844604a01f221b",
  measurementId: "G-XZS807RLR7"
};

export const OWNER_EMAIL = "siddarthkinetix@gmail.com";

export const app = initializeApp(firebaseConfig);
export const auth = getAuth(app);
export const db = getFirestore(app);
