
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

let currentStudent = null;

// ---------------- LOGIN ----------------

loginForm.addEventListener("submit", async (event) => {
  event.preventDefault();

  try {
    await signInWithEmailAndPassword(
      auth,
      document.getElementById("admin-email").value.trim(),
      document.getElementById("password").value
    );
    loginMessage.textContent = "";
  } catch (error) {
    loginMessage.textContent = friendlyError(error.code);
  }
});

studentLoginForm.addEventListener("submit", async (event) => {
  event.preventDefault();

  const id = document.getElementById("student-login-id").value.trim();
  const password = document.getElementById("student-login-password").value;
  const button = document.getElementById("student-login-button");

  button.disabled = true;
  studentLoginMessage.textContent = "Signing in...";

  try {
    await signInWithEmailAndPassword(
      auth,
      id + "@studentportal.invalid",
      password
    );
    studentLoginMessage.textContent = "";
  } catch (error) {
    studentLoginMessage.textContent =
      "Student ID or password is incorrect, or the account has not been created.";
  } finally {
    button.disabled = false;
  }
});

document.getElementById("logout-button").addEventListener("click", () => {
  signOut(auth);
});

document.getElementById("student-logout-button").addEventListener("click", () => {
  signOut(auth);
});

// ---------------- ADMIN: ADD STUDENT ----------------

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

// ---------------- BULK IMPORT ----------------

document.getElementById("bulk-import-button").addEventListener("click", async () => {
  const textarea = document.getElementById("bulk-student-data");
  const message = document.getElementById("bulk-import-message");
  const button = document.getElementById("bulk-import-button");

  const lines = textarea.value.split(/\r?\n/)
    .map(line => line.trim())
    .filter(Boolean);

  if (!lines.length || lines.length % 2 !== 0) {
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

// ---------------- ADMIN: STUDENT LIST AND PHOTOS ----------------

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

        if (!["image/jpeg", "image/png", "image/webp"].includes(file.type)) {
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
            { method: "POST", body: formData }
          );

          const result = await response.json();

          if (!response.ok) {
            throw new Error(result.error?.message || "Upload failed.");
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

// ---------------- STUDENT PROFILE ----------------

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

  currentStudent = {
    id: studentId,
    name: student.fullName || "Student",
    uid: auth.currentUser.uid
  };

  document.getElementById("student-name").textContent = currentStudent.name;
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

  await loadCommunityFeatures();
  startGraduationCountdown();
}

// ---------------- FEATURE NAVIGATION ----------------

document.querySelectorAll("[data-feature]").forEach(button => {
  button.addEventListener("click", () => {
    document.querySelectorAll(".feature-section").forEach(section => {
      section.hidden = true;
    });

    const section = document.getElementById(button.dataset.feature);
    if (section) {
      section.hidden = false;
      section.scrollIntoView({ behavior: "smooth", block: "start" });
    }
  });
});

// ---------------- COMMUNITY POSTS ----------------

function showPosts(collectionName, elementId, emptyMessage) {
  return async function () {
    const container = document.getElementById(elementId);
    container.textContent = "Loading...";

    try {
      const snapshot = await getDocs(collection(db, collectionName));
      container.replaceChildren();

      if (snapshot.empty) {
        container.textContent = emptyMessage;
        return;
      }

      const posts = snapshot.docs.map(doc => doc.data());

      posts.sort((a, b) => {
        const at = a.createdAt?.seconds || 0;
        const bt = b.createdAt?.seconds || 0;
        return bt - at;
      });

      posts.forEach(post => {
        const entry = document.createElement("div");
        entry.className = "feature-entry";

        const author = document.createElement("strong");
        author.textContent = post.authorName || "Student";

        const body = document.createElement("p");
        body.textContent = post.text || "";

        const date = document.createElement("small");
        date.textContent = post.createdAt?.toDate
          ? post.createdAt.toDate().toLocaleString()
          : "Recently posted";

        entry.append(author, body, date);
        container.append(entry);
      });
    } catch (error) {
      container.textContent = "Unable to load posts. Please try again.";
      console.error(error);
    }
  };
}

async function publishPost(collectionName, textValue, messageId) {
  const message = document.getElementById(messageId);
  const text = textValue.trim();

  if (!text) {
    message.textContent = "Please write something first.";
    return;
  }

  if (!currentStudent) {
    message.textContent = "Please sign in again.";
    return;
  }

  try {
    await addDoc(collection(db, collectionName), {
      authorId: currentStudent.uid,
      authorName: currentStudent.name,
      text,
      createdAt: serverTimestamp()
    });

    message.textContent = "Your post was shared successfully!";
    await loadCommunityFeatures();
  } catch (error) {
    message.textContent = "Unable to share. Please try again.";
    console.error(error);
  }
}

// MEMORY WALL
document.getElementById("memory-submit").addEventListener("click", async () => {
  const input = document.getElementById("memory-text");
  await publishPost("memories", input.value, "memory-list");
  if (document.getElementById("memory-list").textContent.includes("successfully")) {
    input.value = "";
  }
});

// DISCUSSIONS AND ANNOUNCEMENTS
document.getElementById("discussion-submit").addEventListener("click", async () => {
  const input = document.getElementById("discussion-text");
  await publishPost("discussions", input.value, "discussion-list");
  input.value = "";
});

// ACHIEVEMENTS
document.getElementById("achievement-submit").addEventListener("click", async () => {
  const title = document.getElementById("achievement-title").value.trim();
  const description = document.getElementById("achievement-description").value.trim();
  const message = document.getElementById("achievement-list");

  if (!title || !description) {
    message.textContent = "Enter an achievement title and description.";
    return;
  }

  try {
    await addDoc(collection(db, "achievements"), {
      authorId: currentStudent.uid,
      authorName: currentStudent.name,
      text: title + "\n" + description,
      createdAt: serverTimestamp()
    });

    document.getElementById("achievement-title").value = "";
    document.getElementById("achievement-description").value = "";
    await loadAchievements();
  } catch (error) {
    message.textContent = "Unable to share achievement.";
  }
});

// ---------------- CLASS PHOTO GALLERY ----------------

async function loadGallery() {
  const container = document.getElementById("gallery-list");
  container.textContent = "Loading photos...";

  try {
    const snapshot = await getDocs(collection(db, "gallery"));
    container.replaceChildren();

    if (snapshot.empty) {
      container.textContent = "No class photos shared yet.";
      return;
    }

    const posts = snapshot.docs.map(doc => doc.data());
    posts.sort((a, b) =>
      (b.createdAt?.seconds || 0) - (a.createdAt?.seconds || 0)
    );

    posts.forEach(post => {
      const entry = document.createElement("div");
      entry.className = "feature-entry";

      const author = document.createElement("strong");
      author.textContent = post.authorName || "Student";

      const image = document.createElement("img");
      image.src = post.photoUrl;
      image.alt = "Class gallery photo";
      image.style.cssText =
        "width:100%;max-height:350px;object-fit:contain;border-radius:10px;margin-top:10px";

      const caption = document.createElement("p");
      caption.textContent = post.caption || "";

      entry.append(author, image, caption);
      container.append(entry);
    });
  } catch (error) {
    container.textContent = "Unable to load gallery.";
  }
}

document.getElementById("gallery-submit").addEventListener("click", async () => {
  const file = document.getElementById("gallery-file").files[0];
  const caption = document.getElementById("gallery-caption").value.trim();
  const message = document.getElementById("gallery-list");
  const button = document.getElementById("gallery-submit");

  if (!file) {
    message.textContent = "Please choose a photo first.";
    return;
  }

  if (!["image/jpeg", "image/png", "image/webp"].includes(file.type) ||
      file.size > 5 * 1024 * 1024) {
    message.textContent = "Choose a JPG, PNG, or WEBP photo up to 5 MB.";
    return;
  }

  button.disabled = true;
  message.textContent = "Uploading photo...";

  try {
    const formData = new FormData();
    formData.append("file", file);
    formData.append("upload_preset", UPLOAD_PRESET);
    formData.append("folder", "student-photos");

    const response = await fetch(
      `https://api.cloudinary.com/v1_1/${CLOUD_NAME}/image/upload`,
      { method: "POST", body: formData }
    );

    const result = await response.json();

    if (!response.ok) {
      throw new Error(result.error?.message || "Upload failed.");
    }

    await addDoc(collection(db, "gallery"), {
      authorId: currentStudent.uid,
      authorName: currentStudent.name,
      photoUrl: result.secure_url,
      caption,
      createdAt: serverTimestamp()
    });

    document.getElementById("gallery-file").value = "";
    document.getElementById("gallery-caption").value = "";
    await loadGallery();
  } catch (error) {
    message.textContent = "Photo sharing failed: " + error.message;
  } finally {
    button.disabled = false;
  }
});

// ---------------- ACHIEVEMENT LIST ----------------

async function loadAchievements() {
  await showPosts(
    "achievements",
    "achievement-list",
    "No achievements shared yet. Be the first!"
  )();
}

// ---------------- QUIZ ----------------

const quizQuestions = [
  {
    question: "What is the normal adult resting heart rate?",
    options: ["40–50 beats/min", "60–100 beats/min", "110–130 beats/min", "140–160 beats/min"],
    answer: 1,
    explanation: "A typical normal adult resting heart rate is 60–100 beats per minute."
  },
  {
    question: "Which vital sign measures the force of blood against artery walls?",
    options: ["Temperature", "Pulse", "Blood pressure", "Respiratory rate"],
    answer: 2,
    explanation: "Blood pressure measures the force of blood against artery walls."
  },
  {
    question: "What is the first step before touching a patient?",
    options: ["Wear gloves", "Perform hand hygiene", "Take temperature", "Prepare medication"],
    answer: 1,
    explanation: "Hand hygiene is essential before patient contact."
  },
  {
    question: "Which position is commonly used to help a patient with breathing difficulty?",
    options: ["Supine", "Prone", "High Fowler's", "Trendelenburg"],
    answer: 2,
    explanation: "High Fowler's position can help improve breathing."
  },
  {
    question: "Which route gives medication directly into a vein?",
    options: ["Oral", "Intramuscular", "Subcutaneous", "Intravenous"],
    answer: 3,
    explanation: "Intravenous medication is administered directly into a vein."
  }
];

let quizIndex = 0;
let quizScore = 0;

document.getElementById("quiz-start").addEventListener("click", () => {
  quizIndex = 0;
  quizScore = 0;
  showQuizQuestion();
});

function showQuizQuestion() {
  const container = document.getElementById("quiz-content");
  const result = document.getElementById("quiz-result");
  result.textContent = "";

  if (quizIndex >= quizQuestions.length) {
    container.textContent = `Quiz completed! Your score is ${quizScore} out of ${quizQuestions.length}.`;
    result.textContent = "Keep learning and improving your nursing knowledge!";
    const restart = document.createElement("button");
    restart.textContent = "Try Again";
    restart.addEventListener("click", () => {
      quizIndex = 0;
      quizScore = 0;
      showQuizQuestion();
    });
    container.append(restart);
    return;
  }

  const q = quizQuestions[quizIndex];
  container.replaceChildren();

  const heading = document.createElement("h3");
  heading.textContent = `Question ${quizIndex + 1} of ${quizQuestions.length}`;

  const question = document.createElement("p");
  question.textContent = q.question;

  container.append(heading, question);

  q.options.forEach((option, index) => {
    const button = document.createElement("button");
    button.type = "button";
    button.textContent = option;
    button.style.display = "block";
    button.style.width = "100%";

    button.addEventListener("click", () => {
      const correct = index === q.answer;
      if (correct) quizScore++;

      result.textContent =
        (correct ? "Correct! " : "Not quite. ") + q.explanation;

      quizIndex++;
      const next = document.createElement("button");
      next.textContent = quizIndex === quizQuestions.length
        ? "See My Score"
        : "Next Question";

      next.addEventListener("click", showQuizQuestion);
      container.replaceChildren(question, next);
    });

    container.append(button);
  });
}

// ---------------- GRADUATION COUNTDOWN ----------------

function startGraduationCountdown() {
  const target = new Date("2027-02-07T00:00:00+03:00").getTime();
  const display = document.getElementById("graduation-countdown");

  function update() {
    const distance = target - Date.now();

    if (distance <= 0) {
      display.textContent = "Happy Graduation! 🎓";
      return;
    }

    const days = Math.floor(distance / 86400000);
    const hours = Math.floor((distance % 86400000) / 3600000);
    const minutes = Math.floor((distance % 3600000) / 60000);
    const seconds = Math.floor((distance % 60000) / 1000);

    display.textContent =
      `${days} days, ${hours} hours, ${minutes} minutes, ${seconds} seconds`;
  }

  update();
  if (window.countdownTimer) clearInterval(window.countdownTimer);
  window.countdownTimer = setInterval(update, 1000);
}

// ---------------- LOAD COMMUNITY FEATURES ----------------

async function loadCommunityFeatures() {
  await Promise.all([
    showPosts("memories", "memory-list", "No memories yet. Share the first one!"),
    loadGallery(),
    showPosts("discussions", "discussion-list", "No discussions yet. Start one!"),
    loadAchievements()
  ].map(task => typeof task === "function" ? task() : task));
}

// ---------------- AUTHENTICATION STATE ----------------

onAuthStateChanged(auth, async (user) => {
  if (!user) {
    currentStudent = null;
    loginPanel.classList.remove("hidden");
    adminPanel.classList.add("hidden");
    studentPanel.classList.add("hidden");
    return;
  }

  if (user.email === ADMIN_EMAIL) {
    currentStudent = null;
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

// ---------------- ERROR MESSAGES ----------------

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
