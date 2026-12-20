/* ==========================================================================
   BorrowBox – Location Dropdowns
   Populates State/UT and District selects from the bundled India dataset.
   City is a free-text field filled by the user.
   ========================================================================== */
(function () {
  const stateSelect = document.getElementById("state");
  const districtSelect = document.getElementById("district");
  if (!stateSelect || !districtSelect) return;

  const locations = Array.isArray(window.BB_INDIA_LOCATIONS) ? window.BB_INDIA_LOCATIONS : [];

  const sortedStates = [...locations].sort((a, b) => a.name.localeCompare(b.name));

  sortedStates.forEach((state) => {
    const option = document.createElement("option");
    option.value = state.name;
    option.textContent = state.name;
    stateSelect.appendChild(option);
  });
  stateSelect.disabled = false;

  stateSelect.addEventListener("change", () => {
    const selected = locations.find((state) => state.name === stateSelect.value);

    districtSelect.innerHTML = '<option value="">Select District</option>';
    districtSelect.disabled = true;

    if (!selected) return;

    [...selected.districts]
      .sort((a, b) => a.name.localeCompare(b.name))
      .forEach((district) => {
        const option = document.createElement("option");
        option.value = district.name;
        option.textContent = district.name;
        districtSelect.appendChild(option);
      });

    districtSelect.disabled = false;
  });
})();
