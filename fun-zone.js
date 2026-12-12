
import { auth, db } from "./firebase-config.js";

import {
  collection,
  addDoc,
  getDocs,
  serverTimestamp
} from "https://www.gstatic.com/firebasejs/12.6.0/firebase-firestore.js";

const studentPanel = document.getElementById("student-panel");
const featureGrid = document.querySelector(".feature-grid");

if (studentPanel && featureGrid) {

  const wheelPrompts = [
    "Share your funniest classroom memory 😂",
    "Give a classmate a genuine compliment ❤️",
    "What will you miss most after graduation?",
    "Share your best nursing study tip 📚",
    "What is your favorite nursing subject?",
    "Describe your class in three words!",
    "Share a song that reminds you of your class 🎵",
    "Give a shout-out to someone who helped you!"
  ];

  const surprises = [
    "You are today's class superstar! 🌟",
    "Your future patients will be lucky to have you! 🩺",
    "Send a thank-you message to a friend. ❤️",
    "You are getting closer to graduation! 🎓",
    "Today's challenge: make someone smile! 😊",
    "Your hard work matters. Keep going! 💪"
  ];

  const bingoTasks = [
    "Borrowed a pen",
    "Helped a classmate",
    "Studied after midnight",
    "Forgot a notebook",
    "Practiced a skill",
    "Shared lunch",
    "Asked a question",
    "Laughed in class",
    "Survived a long day",
    "Made new friends",
    "Reviewed vital signs",
    "Said 'I'm tired!'"
  ];

  function makeElement(tag, text, className) {
    const element = document.createElement(tag);
    if (text !== undefined) element.textContent = text;
    if (className) element.className = className;
    return element;
  }

  function makeButton(label, action) {
    const button = makeElement("button", label);
    button.type = "button";
    button.addEventListener("click", action);
    return button;
  }

  function makeArea(placeholder) {
    const area = makeElement("textarea");
    area.placeholder = placeholder;
    area.maxLength = 500;
    return area;
  }

  function makeStatus() {
    const status = makeElement("p", "", "fun-status");
    status.setAttribute("role", "status");
    return status;
  }

  function addFeature(id, title, description) {
    const card = makeElement("div", undefined, "feature-card");

    card.append(
      makeElement("h3", title),
      makeElement("p", description)
    );

    card.append(makeButton("Open", () => {
      document.querySelectorAll(".feature-section").forEach(section => {
        section.hidden = true;
      });

      const section = document.getElementById(id);
      section.hidden = false;
      section.scrollIntoView({ behavior: "smooth" });
    }));

    featureGrid.append(card);

    const section = makeElement("section", undefined, "feature-section");
    section.id = id;
    section.hidden = true;

    section.append(
      makeElement("h2", title),
      makeElement("p", description)
    );

    studentPanel.append(section);

    return section;
  }

  async function saveFunPost(kind, value, status, list) {
    const user = auth.currentUser;

    if (!user) {
      status.textContent = "Please sign in again.";
      return false;
    }

    const clean = value.trim();

    if (!clean) {
      status.textContent = "Please enter something first.";
      return false;
    }

    try {
      const nameElement = document.getElementById("student-name");
      const authorName = nameElement?.textContent?.trim() || "Student";

      await addDoc(collection(db, "funPosts"), {
        authorId: user.uid,
        authorName,
        kind,
        text: clean,
        createdAt: serverTimestamp()
      });

      status.textContent = "Shared with your classmates! ❤️";

      if (list) {
        await loadFunPosts(kind, list);
      }

      return true;

    } catch (error) {
      console.error(error);
      status.textContent = "Could not share. Please try again.";
      return false;
    }
  }

  async function loadFunPosts(kind, list) {
    list.replaceChildren();

    try {
      const snapshot = await getDocs(collection(db, "funPosts"));

      const posts = snapshot.docs
        .map(doc => doc.data())
        .filter(post => post.kind === kind)
        .sort((a, b) =>
          (b.createdAt?.seconds || 0) -
          (a.createdAt?.seconds || 0)
        );

      if (!posts.length) {
        list.append(makeElement("p", "No posts yet. Be the first!"));
        return posts;
      }

      posts.forEach(post => {
        const item = makeElement("div", undefined, "feature-entry");
        item.append(
          makeElement("strong", post.authorName || "Student"),
          makeElement("p", post.text || "")
        );
        list.append(item);
      });

      return posts;

    } catch (error) {
      console.error(error);
      list.append(makeElement("p", "Unable to load posts."));
      return [];
    }
  }

  // 1. SPIN THE WHEEL
  const wheel = addFeature(
    "fun-wheel-section",
    "🎡 Spin the Wheel",
    "Try a friendly challenge with your classmates."
  );

  const wheelResult = makeElement(
    "div",
    "Tap the button to discover your challenge!",
    "feature-entry"
  );

  wheel.append(
    wheelResult,
    makeButton("SPIN THE WHEEL 🎡", () => {
      const random = Math.floor(Math.random() * wheelPrompts.length);
      wheelResult.textContent = wheelPrompts[random];
    })
  );

  // 2. MYSTERY BOX
  const mystery = addFeature(
    "fun-mystery-section",
    "🎁 Mystery Box",
    "Open a surprise message."
  );

  const mysteryResult = makeElement(
    "div",
    "Your surprise is waiting...",
    "feature-entry"
  );

  mystery.append(
    mysteryResult,
    makeButton("OPEN MY BOX 🎁", () => {
      const random = Math.floor(Math.random() * surprises.length);
      mysteryResult.textContent = surprises[random];
    })
  );

  // 3. CAPTION THIS
  const caption = addFeature(
    "fun-caption-section",
    "📸 Caption This",
    "Write a funny or clever caption inspired by a class photo."
  );

  const captionInput = makeArea("Write your caption...");
  const captionStatus = makeStatus();
  const captionList = makeElement("div");

  caption.append(
    captionInput,
    makeButton("Share Caption", async () => {
      const saved = await saveFunPost(
        "caption",
        captionInput.value,
        captionStatus,
        captionList
      );

      if (saved) captionInput.value = "";
    }),
    captionStatus,
    captionList
  );

  // 4. CLASS SUPERLATIVES
  const awards = addFeature(
    "fun-awards-section",
    "🏆 Class Superlatives",
    "Nominate classmates for positive and respectful awards."
  );

  const awardType = makeElement("select");

  [
    "The Class Comedian",
    "Most Helpful Classmate",
    "Future Head Nurse",
    "Best Team Player",
    "Most Encouraging"
  ].forEach(value => {
    const option = makeElement("option", value);
    option.value = value;
    awardType.append(option);
  });

  const nominee = makeElement("input");
  nominee.placeholder = "Classmate's name";
  nominee.maxLength = 80;

  const awardStatus = makeStatus();
  const awardList = makeElement("div");

  awards.append(
    awardType,
    nominee,
    makeButton("Submit Nomination 🏆", async () => {
      if (!nominee.value.trim()) {
        awardStatus.textContent = "Please enter your classmate's name.";
        return;
      }

      const saved = await saveFunPost(
        "award",
        awardType.value + " — " + nominee.value,
        awardStatus,
        awardList
      );

      if (saved) nominee.value = "";
    }),
    awardStatus,
    awardList
  );

  // 5. NURSING BINGO
  const bingo = addFeature(
    "fun-bingo-section",
    "🎯 Nursing Bingo",
    "Tap the squares that describe your student life."
  );

  const bingoGrid = makeElement("div", undefined, "bingo-grid");

  function newBingoCard() {
    bingoGrid.replaceChildren();

    const shuffled = [...bingoTasks]
      .sort(() => Math.random() - 0.5)
      .slice(0, 9);

    shuffled.forEach(task => {
      const tile = makeButton(task, () => {
        tile.classList.toggle("bingo-done");
      });

      tile.classList.add("bingo-tile");
      bingoGrid.append(tile);
    });
  }

  bingo.append(
    bingoGrid,
    makeButton("NEW BINGO CARD 🎯", newBingoCard)
  );

  newBingoCard();

  // 6. FUTURE ME
  const future = addFeature(
    "fun-future-section",
    "🔮 Future Me",
    "Discover a playful prediction about your nursing future."
  );

  const futureMessages = [
    "You may become an inspiring head nurse! 👩‍⚕️",
    "You could become a respected nursing educator! 📚",
    "You might lead a brilliant healthcare team! 🌟",
    "Your kindness may become your professional signature! ❤️",
    "A great nursing adventure may be waiting for you! ✈️"
  ];

  const futureResult = makeElement(
    "div",
    "Ready for your prediction?",
    "feature-entry"
  );

  future.append(
    futureResult,
    makeButton("REVEAL MY FUTURE 🔮", () => {
      const random = Math.floor(Math.random() * futureMessages.length);
      futureResult.textContent = futureMessages[random];
    })
  );

  // 7. APPRECIATION WALL
  const appreciation = addFeature(
    "fun-appreciation-section",
    "❤️ Appreciation Wall",
    "Leave a kind message for someone in your class."
  );

  const appreciationInput = makeArea("Write a kind message...");
  const appreciationStatus = makeStatus();
  const appreciationList = makeElement("div");

  appreciation.append(
    appreciationInput,
    makeButton("SHARE APPRECIATION ❤️", async () => {
      const saved = await saveFunPost(
        "appreciation",
        appreciationInput.value,
        appreciationStatus,
        appreciationList
      );

      if (saved) appreciationInput.value = "";
    }),
    appreciationStatus,
    appreciationList
  );

  // 8. TODAY'S MOOD
  const mood = addFeature(
    "fun-mood-section",
    "😊 Today's Mood",
    "Choose the emoji that matches your day."
  );

  const moodStatus = makeStatus();
  const moodList = makeElement("div");
  const moodRow = makeElement("div", undefined, "mood-row");

  [
    "😊 Happy",
    "😴 Tired",
    "📚 Studying",
    "💪 Motivated",
    "🥹 Emotional",
    "🎉 Excited"
  ].forEach(label => {
    moodRow.append(
      makeButton(label, () => {
        saveFunPost("mood", label, moodStatus, moodList);
      })
    );
  });

  mood.append(moodRow, moodStatus, moodList);

  // 9. STUDENT XP AND BADGES
  const xp = addFeature(
    "fun-xp-section",
    "🥇 XP & Badges",
    "Earn points for your community contributions."
  );

  const xpResult = makeElement(
    "div",
    "Tap below to check your points!",
    "feature-entry"
  );

  xp.append(
    xpResult,
    makeButton("CHECK MY POINTS 🥇", async () => {
      if (!auth.currentUser) {
        xpResult.textContent = "Please sign in again.";
        return;
      }

      xpResult.textContent = "Loading your points...";

      try {
        const snapshot = await getDocs(collection(db, "funPosts"));

        const mine = snapshot.docs
          .map(doc => doc.data())
          .filter(post => post.authorId === auth.currentUser.uid);

        const points = mine.length;

        const badge =
          points >= 10 ? "Community Champion 🏆" :
          points >= 5 ? "Kindness Star ⭐" :
          points >= 1 ? "Friendly Contributor 🌱" :
          "New Member 🌼";

        xpResult.textContent =
          "Your points: " + points + " · Badge: " + badge;

      } catch (error) {
        console.error(error);
        xpResult.textContent = "Unable to load your points.";
      }
    })
  );

  // 10. DIGITAL GRADUATION YEARBOOK
  const yearbook = addFeature(
    "fun-yearbook-section",
    "💌 Digital Graduation Yearbook",
    "Write a message your classmates can remember."
  );

  const yearInput = makeArea(
    "My message to our graduating class..."
  );

  const yearStatus = makeStatus();
  const yearList = makeElement("div");

  yearbook.append(
    yearInput,
    makeButton("ADD TO YEARBOOK 💌", async () => {
      const saved = await saveFunPost(
        "yearbook",
        yearInput.value,
        yearStatus,
        yearList
      );

      if (saved) yearInput.value = "";
    }),
    yearStatus,
    yearList
  );

  // Load existing shared posts
  loadFunPosts("caption", captionList);
  loadFunPosts("award", awardList);
  loadFunPosts("appreciation", appreciationList);
  loadFunPosts("mood", moodList);
  loadFunPosts("yearbook", yearList);

  // Extra styling
  const style = document.createElement("style");
  style.textContent = `
    .fun-status {
      color: #3169a6;
      font-size: 14px;
    }

    .bingo-grid {
      display: grid;
      grid-template-columns: repeat(3, minmax(0, 1fr));
      gap: 7px;
      margin: 14px 0;
    }

    .bingo-tile {
      min-height: 78px;
      font-size: 12px;
      padding: 8px;
    }

    .bingo-tile.bingo-done {
      background: #d8f3df;
      color: #176b35;
      text-decoration: line-through;
    }

    .mood-row {
      display: flex;
      flex-wrap: wrap;
      gap: 8px;
    }
  `;

  document.head.append(style);
}
