
import { auth, db } from "./firebase-config.js";

import {
  signInWithEmailAndPassword,
  signOut,
  onAuthStateChanged
} from "https://www.gstatic.com/firebasejs/12.6.0/firebase-auth.js";

import {
  collection,
  addDoc,
  getDocs,
  serverTimestamp
} from "https://www.gstatic.com/firebasejs/12.6.0/firebase-firestore.js";

const ADMIN_EMAIL = "cherutegegn590@gmail.com";

const loginPanel = document.getElementById("login-panel");
const adminPanel = document.getElementById("admin-panel");
const loginForm = document.getElementById("login-form");
const loginMessage = document.getElementById("login-message");
const adminMessage = document.getElementById("admin-message");
const studentsList = document.getElementById("students-list");

loginForm.addEventListener("submit", async (event) => {
  event.preventDefault();

  const email = document.getElementById("admin-email").value.trim();
  const password = document.getElementById("password").value;
  const button = document.getElementById("login-button");

  button.disabled = true;
  loginMessage.textContent = "Signing in...";

  try {
    await signInWithEmailAndPassword(auth, email, password);
  } catch (error) {
    loginMessage.textContent = friendlyError(error.code);
  } finally {
    button.disabled = false;
  }
});

document.getElementById("logout-button").addEventListener("click", () => {
  signOut(auth);
});

document.getElementById("student-form").addEventListener("submit", async (event) => {
  event.preventDefault();

  const button = document.getElementById("save-student-button");
  button.disabled = true;
  adminMessage.textContent = "Saving student record...";

  try {
    await addDoc(collection(db, "students"), {
      studentId: document.getElementById("new-student-id").value.trim(),
      fullName: document.getElementById("new-student-name").value.trim(),
      department: document.getElementById("new-student-department").value.trim(),
      academicYear: document.getElementById("new-student-year").value.trim(),
      status: document.getElementById("new-student-status").value,
      createdAt: serverTimestamp()
    });

    event.target.reset();
    adminMessage.textContent = "Student record saved successfully.";
    await loadStudents();

  } catch (error) {
    adminMessage.textContent = friendlyError(error.code);
  } finally {
    button.disabled = false;
  }
});
document.getElementById("bulk-import-button").addEventListener("click", async () => {
  const textarea = document.getElementById("bulk-student-data");
  const message = document.getElementById("bulk-import-message");
  const button = document.getElementById("bulk-import-button");

  const lines = textarea.value
    .split(/\r?\n/)
    .map(line => line.trim())
    .filter(Boolean);

  if (lines.length === 0 || lines.length % 2 !== 0) {
    message.textContent = "Please enter each student's name followed by their ID.";
    return;
  }

  button.disabled = true;
  message.textContent = "Importing students...";

  try {
    const snapshot = await getDocs(collection(db, "students"));
    const existingIds = new Set(
      snapshot.docs.map(d => String(d.data().studentId || ""))
    );

    let imported = 0;
    let skipped = 0;

    for (let i = 0; i < lines.length; i += 2) {
      const name = lines[i];
      const studentId = lines[i + 1];

      if (existingIds.has(studentId)) {
        skipped++;
        continue;
      }

      await addDoc(collection(db, "students"), {
        fullName: name,
        studentId: studentId,
        department: "Nursing",
        academicYear: "4th Year",
        status: "Active",
        createdAt: serverTimestamp()
      });

      existingIds.add(studentId);
      imported++;
    }

    message.textContent =
      `Successfully imported ${imported} students. Skipped ${skipped} duplicates.`;

    textarea.value = "";
    await loadStudents();

  } catch (error) {
    message.textContent = "Import failed: " + error.message;
  } finally {
    button.disabled = false;
  }
});
async function loadStudents() {
  studentsList.textContent = "Loading student records...";

  try {
    const snapshot = await getDocs(collection(db, "students"));
    studentsList.replaceChildren();

    if (snapshot.empty) {
      studentsList.textContent = "No student records yet.";
      return;
    }

    snapshot.forEach((studentDoc) => {
      const student = studentDoc.data();

      const item = document.createElement("div");
      item.className = "student-item";

      const name = document.createElement("strong");
      name.textContent = student.fullName || "Name not provided";

      const details = document.createElement("span");
      details.textContent = [
        student.studentId,
        student.department,
        student.academicYear,
        student.status
      ].filter(Boolean).join(" • ");

      item.append(name, details);
      studentsList.append(item);
    });

  } catch (error) {
    studentsList.textContent = friendlyError(error.code);
  }
}

onAuthStateChanged(auth, async (user) => {
  if (!user) {
    loginPanel.classList.remove("hidden");
    adminPanel.classList.add("hidden");
    return;
  }

  if (user.email !== ADMIN_EMAIL) {
    await signOut(auth);
    loginMessage.textContent = "This account is not authorized.";
    return;
  }

  loginPanel.classList.add("hidden");
  adminPanel.classList.remove("hidden");

  document.getElementById("admin-account").textContent = user.email;

  await loadStudents();
});

function friendlyError(code) {
  const messages = {
    "auth/invalid-credential": "Incorrect email or password.",
    "auth/user-not-found": "Administrator account not found.",
    "auth/wrong-password": "Incorrect password.",
    "auth/invalid-email": "Invalid email address.",
    "auth/too-many-requests": "Too many attempts. Please wait.",
    "auth/network-request-failed": "Check your internet connection."
  };

  return messages[code] || "Something went wrong. Please try again.";
}
