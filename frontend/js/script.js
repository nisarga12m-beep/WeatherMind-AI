// 1. MOBILE NAVIGATION MENU TOGGLE
const menuToggle = document.getElementById("menuToggle");
const navLinks = document.getElementById("navLinks");

if (menuToggle && navLinks) {
  menuToggle.addEventListener("click", () => {
    navLinks.classList.toggle("open");
  });
}

// 2. HOME PAGE CITY SEARCH BOX
const homeSearchForm = document.getElementById("homeSearchForm");
const cityInput = document.getElementById("cityInput");

if (homeSearchForm && cityInput) {
  homeSearchForm.addEventListener("submit", (event) => {
    // Stop the browser from refreshing the page
    event.preventDefault();

    const city = cityInput.value.trim();

    if (city === "") {
      alert("Please enter a city name.");
      return;
    }

    // Save the city in the browser so Phase 2 (Dashboard) can read it later
    localStorage.setItem("selectedCity", city);

    // Temporary Phase 1 feedback until we build dashboard.html
    alert(`Saved "${city}"! In Phase 2, this will open live weather on the Dashboard.`);
    cityInput.value = "";
  });
}

// 3. SUGGESTED QUESTION CHIPS
const questionChips = document.querySelectorAll(".question-chip");
const orbStatus = document.querySelector(".orb-status");

questionChips.forEach((chip) => {
  chip.addEventListener("click", () => {
    // Remove extra quote marks around the button text
    const question = chip.textContent.replaceAll('"', "");

    // Save the question so Phase 3 (AI Assistant) can read it later
    localStorage.setItem("suggestedQuestion", question);

    // Give immediate visual feedback under the AI orb
    if (orbStatus) {
      orbStatus.textContent = `Selected: "${question}"`;
    }
  });
});