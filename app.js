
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
  query,
  where,
  serverTimestamp,
  updateDoc
} from "https://www.gstatic.com/firebasejs/12.6.0/firebase-firestore.js";

const ADMIN_EMAIL = "cherutegegn590@gmail.com";

// Cloudinary settings
const CLOUD_NAME = "waxgkmd3";
const UPLOAD_PRESET = "student_photos";

const loginPanel = document.getElementById("login-panel");
const adminPanel = document.getElementById("admin-panel");
const studentPanel = document.getElementById("student-panel");

const loginForm = document.getElementById("login-form");
const studentLoginForm = document.getElementById("student-login-form");

const loginMessage = document.getElementById("login-message");
const studentLoginMessage = document.getElementById("student-login-message");
const adminMessage = document.getElementById("admin-message");
const studentsList = document.getElementById("students-list");

// ADMIN LOGIN
loginForm.addEventListener("submit", async (event) => {
  event.preventDefault();

  const email = document.getElementById("admin-email").value.trim();
  const password = document.getElementById("password").value;

  try {
    await signInWithEmailAndPassword(auth, email, password);
    loginMessage.textContent = "";
  } catch (error) {
    loginMessage.textContent = friendlyError(error.code);
  }
});

// STUDENT LOGIN
studentLoginForm.addEventListener("submit", async (event) => {
  event.preventDefault();

  const studentId = document.getElementById("student-login-id").value.trim();
  const password = document.getElementById("student-login-password").value;

  const button = document.getElementById("student-login-button");
  button.disabled = true;
  studentLoginMessage.textContent = "Signing in...";

  try {
    const email = studentId + "@studentportal.invalid";
    await signInWithEmailAndPassword(auth, email, password);
    studentLoginMessage.textContent = "";
  } catch (error) {
    studentLoginMessage.textContent =
      "Student ID or password is incorrect, or the account has not been created.";
  } finally {
    button.disabled = false;
  }
});

// LOGOUT
document.getElementById("logout-button").addEventListener("click", () => {
  signOut(auth);
});

document.getElementById("student-logout-button").addEventListener("click", () => {
  signOut(auth);
});

// ADD ONE STUDENT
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

// BULK IMPORT
document.getElementById("bulk-import-button").addEventListener("click", async () => {
  const textarea = document.getElementById("bulk-student-data");
  const message = document.getElementById("bulk-import-message");
  const button = document.getElementById("bulk-import-button");

  const lines = textarea.value.split(/\r?\n/)
    .map(line => line.trim())
    .filter(Boolean);

  if (lines.length === 0 || lines.length % 2 !== 0) {
    message.textContent = "Enter each student's name followed by their ID.";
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
        studentId,
        department: "Nursing",
        academicYear: "4th Year",
        status: "Active",
        createdAt: serverTimestamp()
      });

      existingIds.add(studentId);
      imported++;
    }

    message.textContent =
      `Imported ${imported} students. Skipped ${skipped} duplicates.`;

    textarea.value = "";
    await loadStudents();

  } catch (error) {
    message.textContent = "Import failed: " + error.message;
  } finally {
    button.disabled = false;
  }
});

// LOAD ADMIN STUDENT LIST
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

      const photo = document.createElement("img");
      photo.className = "admin-student-photo";
      photo.alt = "Student photo";

      if (student.photoUrl) {
        photo.src = student.photoUrl;
      } else {
        photo.hidden = true;
      }

      const controls = document.createElement("div");
      controls.className = "photo-controls";

      const fileInput = document.createElement("input");
      fileInput.type = "file";
      fileInput.accept = "image/jpeg,image/png,image/webp";

      const uploadButton = document.createElement("button");
      uploadButton.type = "button";
      uploadButton.textContent = "Upload Photo";

      const status = document.createElement("span");
      status.className = "photo-message";

      uploadButton.addEventListener("click", async () => {
        const file = fileInput.files[0];

        if (!file) {
          status.textContent = "Please select a photo first.";
          return;
        }

        const allowedTypes = ["image/jpeg", "image/png", "image/webp"];

        if (!allowedTypes.includes(file.type)) {
          status.textContent = "Choose JPG, PNG, or WEBP only.";
          return;
        }

        if (file.size > 5 * 1024 * 1024) {
          status.textContent = "Photo must be 5 MB or smaller.";
          return;
        }

        uploadButton.disabled = true;
        status.textContent = "Uploading photo...";

        try {
          const formData = new FormData();
          formData.append("file", file);
          formData.append("upload_preset", UPLOAD_PRESET);
          formData.append("folder", "student-photos");

          const response = await fetch(
            `https://api.cloudinary.com/v1_1/${CLOUD_NAME}/image/upload`,
            {
              method: "POST",
              body: formData
            }
          );

          const result = await response.json();

          if (!response.ok) {
            throw new Error(result.error?.message || "Cloudinary upload failed.");
          }

          await updateDoc(studentDoc.ref, {
            photoUrl: result.secure_url
          });

          photo.src = result.secure_url;
          photo.hidden = false;

          status.textContent = "Photo uploaded successfully!";
          fileInput.value = "";

        } catch (error) {
          status.textContent = "Upload failed: " + error.message;
        } finally {
          uploadButton.disabled = false;
        }
      });

      controls.append(fileInput, uploadButton, status);
      item.append(name, details, photo, controls);
      studentsList.append(item);
    });

  } catch (error) {
    studentsList.textContent = friendlyError(error.code);
  }
}

// LOAD ONE STUDENT'S OWN RECORD
async function loadStudentDashboard(studentId) {
  const studentQuery = query(
    collection(db, "students"),
    where("studentId", "==", studentId)
  );

  const snapshot = await getDocs(studentQuery);

  if (snapshot.empty || snapshot.size !== 1) {
    throw new Error("Student record not found.");
  }

  const student = snapshot.docs[0].data();

  document.getElementById("student-name").textContent = student.fullName || "";
  document.getElementById("student-id-display").textContent = student.studentId || "";
  document.getElementById("student-department").textContent = student.department || "";
  document.getElementById("student-year").textContent = student.academicYear || "";
  document.getElementById("student-status").textContent = student.status || "";

  const photo = document.getElementById("student-photo");

  if (student.photoUrl) {
    photo.src = student.photoUrl;
    photo.hidden = false;
  } else {
    photo.removeAttribute("src");
    photo.hidden = true;
  }

  loginPanel.classList.add("hidden");
  adminPanel.classList.add("hidden");
  studentPanel.classList.remove("hidden");
}

// AUTHENTICATION STATE
onAuthStateChanged(auth, async (user) => {
  if (!user) {
    loginPanel.classList.remove("hidden");
    adminPanel.classList.add("hidden");
    studentPanel.classList.add("hidden");
    return;
  }

  if (user.email === ADMIN_EMAIL) {
    loginPanel.classList.add("hidden");
    studentPanel.classList.add("hidden");
    adminPanel.classList.remove("hidden");

    document.getElementById("admin-account").textContent = user.email;
    await loadStudents();
    return;
  }

  const match = user.email.match(/^([0-9]+)@studentportal\.invalid$/);

  if (!match) {
    await signOut(auth);
    loginMessage.textContent = "This account is not authorized.";
    return;
  }

  try {
    await loadStudentDashboard(match[1]);
  } catch (error) {
    studentLoginMessage.textContent = error.message;
    await signOut(auth);
  }
});

// FRIENDLY ERROR MESSAGES
function friendlyError(code) {
  const messages = {
    "auth/invalid-credential": "Incorrect email or password.",
    "auth/user-not-found": "Account not found.",
    "auth/wrong-password": "Incorrect password.",
    "auth/invalid-email": "Invalid email address.",
    "auth/too-many-requests": "Too many attempts. Please wait.",
    "auth/network-request-failed": "Check your internet connection."
  };

  return messages[code] || "Something went wrong. Please try again.";
}
