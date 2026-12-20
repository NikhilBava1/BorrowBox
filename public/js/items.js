/* ==========================================================================
   BorrowBox – Item Management Pages
   Handles add-item.html (create/edit) and my-items.html (owner inventory).
   ========================================================================== */

/* --------------------------------------------------------------------------
   Add / Edit Item
   -------------------------------------------------------------------------- */

async function bbRenderAddItemPage(container, user) {
  const editId = bbGetUrlParam("item");
  let existing = null;

  if (editId) {
    container.innerHTML = `
      <div class="panel p-5 text-center text-muted">
        <div class="spinner-border text-primary mb-2" role="status"><span class="visually-hidden">Loading…</span></div>
        <div class="small">Loading item details…</div>
      </div>
    `;
    try {
      const data = await window.bbApi.get(`/items/${encodeURIComponent(editId)}`, {
        redirectOnUnauthorized: true
      });
      existing = data.item;
      if (!existing || existing.ownerId !== user.id) {
        container.innerHTML = `
          <div class="panel p-5 text-center">
            <i class="bi bi-shield-exclamation display-4 text-danger mb-3"></i>
            <h2 class="text-navy">Cannot edit this item</h2>
            <p class="text-muted">You can only edit items that you own.</p>
            <a href="my-items.html" class="btn btn-bb-primary mt-2">Back to My Items</a>
          </div>
        `;
        return;
      }
    } catch (error) {
      container.innerHTML = `
        <div class="panel p-5 text-center">
          <i class="bi bi-exclamation-triangle display-4 text-danger mb-3"></i>
          <h2 class="text-navy">Item not found</h2>
          <p class="text-muted">${bbEscapeHTML(error.message || "Could not load item.")}</p>
          <a href="my-items.html" class="btn btn-bb-primary mt-2">Back to My Items</a>
        </div>
      `;
      return;
    }
  }

  const isEdit = Boolean(existing);
  const item = existing;

  container.innerHTML = `
    <div class="page-heading mb-4">
      <h1>${isEdit ? "Edit Item" : "Add Item"}</h1>
      <p>${isEdit ? "Update your listing details." : "Share an item with students in your college."}</p>
    </div>

    <div class="row justify-content-center">
      <div class="col-xl-9">
        <form id="itemForm" class="panel p-4" novalidate>
          <div class="row g-3">
            <div class="col-md-8">
              <label class="form-label" for="itemName">Item Name</label>
              <input type="text" class="form-control" id="itemName" placeholder="e.g. Scientific Calculator" value="${bbEscapeHTML(item?.title || "")}" required>
              <div class="invalid-feedback" id="itemNameError"></div>
            </div>
            <div class="col-md-4">
              <label class="form-label" for="itemCategory">Category</label>
              <select class="form-select" id="itemCategory" required>
                <option value="">Select category</option>
                ${BB_CATEGORIES.map((category) => `<option ${item?.category === category ? "selected" : ""}>${bbEscapeHTML(category)}</option>`).join("")}
              </select>
              <div class="invalid-feedback" id="itemCategoryError"></div>
            </div>

            <div class="col-12">
              <label class="form-label" for="itemDescription">Item Description</label>
              <textarea class="form-control" id="itemDescription" rows="4" placeholder="Describe condition, contents, usage notes and anything borrowers should know." required>${bbEscapeHTML(item?.description || "")}</textarea>
              <div class="invalid-feedback" id="itemDescriptionError"></div>
            </div>

            <div class="col-md-4">
              <label class="form-label" for="itemCondition">Item Condition</label>
              <select class="form-select" id="itemCondition" required>
                ${BB_CONDITIONS.map((condition) => `<option ${item?.condition === condition ? "selected" : ""}>${condition}</option>`).join("")}
              </select>
              <div class="invalid-feedback" id="itemConditionError"></div>
            </div>
            <div class="col-md-4">
              <label class="form-label" for="maxBorrowDays">Max Borrow Days</label>
              <input type="number" class="form-control" id="maxBorrowDays" min="1" max="90" value="${item?.maxBorrowDays || 7}" required>
              <div class="invalid-feedback" id="maxBorrowDaysError"></div>
            </div>
            <div class="col-md-4">
              <label class="form-label" for="itemDuration">Preferred Duration Label</label>
              <input type="text" class="form-control" id="itemDuration" placeholder="e.g. 3 days, 1 week" value="${bbEscapeHTML(item?.preferredDuration || "")}">
            </div>

            <div class="col-md-6">
              <label class="form-label" for="availableFrom">Available From</label>
              <input type="date" class="form-control" id="availableFrom" value="${item?.availableFrom || bbTodayISO()}" required>
              <div class="invalid-feedback" id="availableFromError"></div>
            </div>
            <div class="col-md-6">
              <label class="form-label" for="availableUntil">Available Until</label>
              <input type="date" class="form-control" id="availableUntil" value="${item?.availableUntil || bbDateOffset(30)}" required>
              <div class="invalid-feedback" id="availableUntilError"></div>
            </div>

            <div class="col-12">
              <label class="form-label" for="itemInstructions">Additional Instructions</label>
              <textarea class="form-control" id="itemInstructions" rows="3" placeholder="Pickup location, care instructions...">${bbEscapeHTML(item?.instructions || "")}</textarea>
            </div>

            <div class="col-12">
              <label class="form-label" for="depositNotes">Deposit / Handover Notes (Optional)</label>
              <input type="text" class="form-control" id="depositNotes" placeholder="e.g. College ID verification at pickup" value="${bbEscapeHTML(item?.depositNotes || "")}">
            </div>

            <div class="col-12">
              <label class="form-label" for="itemImage">Upload Item Images (up to 5)</label>
              <input type="file" class="form-control" id="itemImage" accept="image/*" multiple>
              <div class="form-text">${isEdit ? "Leave empty to keep existing images; uploading new files replaces existing images." : "Leave empty to use the default placeholder image."}</div>
              <div class="invalid-feedback" id="itemImageError"></div>
            </div>

            <div class="col-12">
              <div class="border rounded-4 p-3 bg-soft">
                <div class="small text-muted mb-2">Image Preview</div>
                <div id="imagePreviewStrip" class="d-flex flex-wrap gap-2">
                  <img id="imagePreview" src="${bbEscapeHTML(item?.primaryImage || "assets/images/item-placeholder.svg")}" alt="Item preview" class="img-fluid rounded-3" style="max-height:220px;object-fit:cover;" onerror="bbImageFallback(this)">
                </div>
              </div>
            </div>
          </div>

          <div class="auth-alert error mt-3" id="itemFormAlert" style="display:none;"></div>

          <div class="d-flex flex-wrap gap-2 mt-4">
            <button type="submit" class="btn btn-bb-primary btn-lg" id="saveItemSubmitBtn">
              <i class="bi bi-check-circle me-2"></i>${isEdit ? "Save Changes" : "Publish Item"}
            </button>
            <a href="my-items.html" class="btn btn-bb-dark btn-lg">Cancel</a>
          </div>
        </form>
      </div>
    </div>
  `;

  const imageInput = document.getElementById("itemImage");
  const previewStrip = document.getElementById("imagePreviewStrip");
  imageInput?.addEventListener("change", () => {
    const files = Array.from(imageInput.files || []).slice(0, 5);
    if (!files.length) return;
    previewStrip.innerHTML = "";
    files.forEach((file) => {
      const reader = new FileReader();
      reader.onload = (event) => {
        const img = document.createElement("img");
        img.src = event.target.result;
        img.alt = file.name;
        img.className = "rounded-3 border";
        img.style.maxHeight = "160px";
        img.style.objectFit = "cover";
        previewStrip.appendChild(img);
      };
      reader.readAsDataURL(file);
    });
  });

  document.getElementById("itemForm")?.addEventListener("submit", (event) => {
    event.preventDefault();
    bbSubmitItemForm(isEdit ? item : null);
  });
}

async function bbSubmitItemForm(existingItem) {
  const form = document.getElementById("itemForm");
  const alertBox = document.getElementById("itemFormAlert");
  const submitBtn = document.getElementById("saveItemSubmitBtn");

  const fields = {
    title: document.getElementById("itemName"),
    category: document.getElementById("itemCategory"),
    description: document.getElementById("itemDescription"),
    condition: document.getElementById("itemCondition"),
    maxBorrowDays: document.getElementById("maxBorrowDays"),
    availableFrom: document.getElementById("availableFrom"),
    availableUntil: document.getElementById("availableUntil")
  };
  const errors = {
    title: document.getElementById("itemNameError"),
    category: document.getElementById("itemCategoryError"),
    description: document.getElementById("itemDescriptionError"),
    condition: document.getElementById("itemConditionError"),
    maxBorrowDays: document.getElementById("maxBorrowDaysError"),
    availableFrom: document.getElementById("availableFromError"),
    availableUntil: document.getElementById("availableUntilError")
  };

  const showAlert = (message) => {
    alertBox.className = "auth-alert error";
    alertBox.innerHTML = `<i class="bi bi-exclamation-triangle me-2"></i>${bbEscapeHTML(message)}`;
    alertBox.style.display = "block";
  };

  if (alertBox) alertBox.style.display = "none";
  bbClearFormErrors(form);

  let valid = true;
  Object.entries(fields).forEach(([key, field]) => {
    if (!field.value.trim()) {
      bbSetFieldError(field, errors[key], "This field is required.");
      valid = false;
    }
  });

  if (
    fields.availableFrom.value &&
    fields.availableUntil.value &&
    fields.availableUntil.value < fields.availableFrom.value
  ) {
    bbSetFieldError(fields.availableUntil, errors.availableUntil, "Available until must be after available from.");
    valid = false;
  }

  const maxDays = Number(fields.maxBorrowDays.value);
  if (!Number.isInteger(maxDays) || maxDays < 1 || maxDays > 90) {
    bbSetFieldError(fields.maxBorrowDays, errors.maxBorrowDays, "Enter a whole number between 1 and 90.");
    valid = false;
  }

  if (!valid) {
    showAlert("Please fix the highlighted fields and try again.");
    return;
  }

  const formData = new FormData();
  formData.append("title", fields.title.value.trim());
  formData.append("category", fields.category.value);
  formData.append("description", fields.description.value.trim());
  formData.append("condition", fields.condition.value);
  formData.append("maxBorrowDays", String(maxDays));
  formData.append(
    "preferredDuration",
    document.getElementById("itemDuration").value.trim() || `${maxDays} days`
  );
  formData.append("availableFrom", fields.availableFrom.value);
  formData.append("availableUntil", fields.availableUntil.value);
  formData.append("instructions", document.getElementById("itemInstructions").value.trim());
  formData.append("depositNotes", document.getElementById("depositNotes").value.trim());

  const imageInput = document.getElementById("itemImage");
  const files = Array.from(imageInput?.files || []).slice(0, 5);
  files.forEach((file) => {
    formData.append("images", file);
  });

  const originalHTML = submitBtn.innerHTML;
  submitBtn.disabled = true;
  submitBtn.innerHTML = `<span class="spinner-border spinner-border-sm me-2"></span>${existingItem ? "Saving…" : "Publishing…"}`;

  try {
    if (existingItem) {
      await window.bbApi.patch(`/items/${encodeURIComponent(existingItem.id)}`, formData, {
        redirectOnUnauthorized: true
      });
      bbShowToast("Item updated successfully.", "success");
    } else {
      await window.bbApi.post("/items", formData, { redirectOnUnauthorized: true });
      bbShowToast("Item published successfully.", "success");
    }
    setTimeout(() => {
      window.location.href = "my-items.html";
    }, 550);
  } catch (error) {
    if (error.fieldMap) {
      Object.entries(error.fieldMap).forEach(([field, message]) => {
        if (fields[field] && errors[field]) {
          bbSetFieldError(fields[field], errors[field], message);
        }
      });
    }
    showAlert(error.message || "Could not save item.");
  } finally {
    submitBtn.disabled = false;
    submitBtn.innerHTML = originalHTML;
  }
}

/* --------------------------------------------------------------------------
   My Listed Items
   -------------------------------------------------------------------------- */

async function bbRenderMyItemsPage(container, user) {
  container.innerHTML = `
    <div class="page-heading d-flex flex-column flex-lg-row justify-content-between align-items-lg-center gap-3 mb-4">
      <div>
        <h1>My Listed Items</h1>
        <p>Manage items you are lending to other students.</p>
      </div>
      <a href="add-item.html" class="btn btn-bb-primary"><i class="bi bi-plus-circle me-2"></i>Add Item</a>
    </div>
    <div class="panel p-5 text-center text-muted">
      <div class="spinner-border text-primary mb-2" role="status"><span class="visually-hidden">Loading…</span></div>
      <div class="small">Loading your listed items…</div>
    </div>
  `;

  let items = [];
  try {
    const data = await window.bbApi.get("/items/mine", { redirectOnUnauthorized: true });
    items = data.items || [];
  } catch (error) {
    container.innerHTML = `
      <div class="panel p-5 text-center">
        <i class="bi bi-exclamation-triangle display-4 text-danger mb-3"></i>
        <h2 class="text-navy">Unable to load items</h2>
        <p class="text-muted">${bbEscapeHTML(error.message || "Please try again.")}</p>
      </div>
    `;
    bbShowToast(error.message || "Could not load your items.", "error");
    return;
  }

  container.innerHTML = `
    <div class="page-heading d-flex flex-column flex-lg-row justify-content-between align-items-lg-center gap-3 mb-4">
      <div>
        <h1>My Listed Items</h1>
        <p>Manage items you are lending to other students.</p>
      </div>
      <a href="add-item.html" class="btn btn-bb-primary"><i class="bi bi-plus-circle me-2"></i>Add Item</a>
    </div>

    ${items.length ? `
      <div class="row g-4">
        ${items.map((item) => bbMyItemCardHTML(item)).join("")}
      </div>
    ` : `
      <div class="panel p-5 text-center">
        <i class="bi bi-box-seam display-4 text-muted mb-3"></i>
        <h2 class="text-navy">No items listed yet</h2>
        <p class="text-muted">Share your first item with the campus community.</p>
        <a href="add-item.html" class="btn btn-bb-primary mt-3">Add Item</a>
      </div>
    `}

    <div class="modal fade" id="deleteItemModal" tabindex="-1" aria-hidden="true">
      <div class="modal-dialog modal-dialog-centered">
        <div class="modal-content">
          <div class="modal-header">
            <h5 class="modal-title text-navy">Delete Item</h5>
            <button type="button" class="btn-close" data-bs-dismiss="modal" aria-label="Close"></button>
          </div>
          <div class="modal-body">
            <p class="mb-0">Are you sure you want to delete <strong id="deleteItemName"></strong>? This cannot be undone.</p>
          </div>
          <div class="modal-footer">
            <button type="button" class="btn btn-bb-dark" data-bs-dismiss="modal">Cancel</button>
            <button type="button" class="btn btn-bb-danger" id="confirmDeleteItem">Delete</button>
          </div>
        </div>
      </div>
    </div>
  `;

  let pendingDeleteId = null;
  container.querySelectorAll("[data-delete-item]").forEach((button) => {
    button.addEventListener("click", () => {
      pendingDeleteId = button.dataset.deleteItem;
      const item = items.find((entry) => entry.id === pendingDeleteId);
      document.getElementById("deleteItemName").textContent = item?.title || "this item";
      bootstrap.Modal.getOrCreateInstance(document.getElementById("deleteItemModal")).show();
    });
  });

  container.querySelectorAll("[data-toggle-availability]").forEach((button) => {
    button.addEventListener("click", async () => {
      const itemId = button.dataset.toggleAvailability;
      const currentStatus = button.dataset.currentStatus;
      const nextStatus =
        currentStatus === BB_ITEM_STATUS.AVAILABLE
          ? BB_ITEM_STATUS.UNAVAILABLE
          : BB_ITEM_STATUS.AVAILABLE;

      button.disabled = true;
      try {
        await window.bbApi.patch(
          `/items/${encodeURIComponent(itemId)}/availability`,
          { availabilityStatus: nextStatus },
          { redirectOnUnauthorized: true }
        );
        bbShowToast(`Item marked as ${nextStatus}.`, "success");
        await bbRenderMyItemsPage(container, user);
      } catch (error) {
        button.disabled = false;
        bbShowToast(error.message || "Could not update availability.", "error");
      }
    });
  });

  document.getElementById("confirmDeleteItem")?.addEventListener("click", async () => {
    if (!pendingDeleteId) return;
    const confirmBtn = document.getElementById("confirmDeleteItem");
    confirmBtn.disabled = true;
    try {
      await window.bbApi.del(`/items/${encodeURIComponent(pendingDeleteId)}`, undefined, {
        redirectOnUnauthorized: true
      });
      bootstrap.Modal.getInstance(document.getElementById("deleteItemModal"))?.hide();
      bbShowToast("Item deleted successfully.", "success");
      await bbRenderMyItemsPage(container, user);
    } catch (error) {
      confirmBtn.disabled = false;
      bbShowToast(error.message || "Could not delete item.", "error");
    }
  });
}

function bbMyItemCardHTML(item) {
  const pendingCount = Number(item.pendingRequestsCount || 0);
  const borrower = item.activeBorrowing?.borrower || null;
  const canDelete = item.canDelete !== false;

  return `
    <div class="col-12 col-md-6 col-xl-4">
      <article class="bb-card h-100">
        <div class="item-card-img">
          <img src="${bbEscapeHTML(item.primaryImage || "assets/images/item-placeholder.svg")}" alt="${bbEscapeHTML(item.title)}" loading="lazy" onerror="bbImageFallback(this)">
        </div>
        <div class="bb-card-body d-flex flex-column">
          <div class="d-flex justify-content-between align-items-start gap-2 mb-2">
            <span class="badge-soft badge-approved">${bbEscapeHTML(item.category)}</span>
            ${bbStatusBadge(item.availabilityStatus)}
          </div>
          <h3 class="h5 fw-bold text-navy mb-1">${bbEscapeHTML(item.title)}</h3>
          <p class="text-muted small mb-2">${bbEscapeHTML(item.description || "").slice(0, 90)}${(item.description || "").length > 90 ? "…" : ""}</p>
          <div class="meta-row"><i class="bi bi-inbox"></i><span>${pendingCount} pending request${pendingCount === 1 ? "" : "s"}</span></div>
          ${borrower ? `<div class="meta-row"><i class="bi bi-person-badge"></i><span>Borrowed by ${bbEscapeHTML(borrower.fullName)}</span></div>` : ""}
          <div class="d-flex flex-wrap gap-2 mt-3 pt-2">
            <a href="item-details.html?id=${encodeURIComponent(item.id)}" class="btn btn-sm btn-bb-dark">View</a>
            <a href="add-item.html?item=${encodeURIComponent(item.id)}" class="btn btn-sm btn-bb-primary">Edit</a>
            <a href="requests.html?item=${encodeURIComponent(item.id)}" class="btn btn-sm btn-bb-light border">Requests</a>
            ${item.availabilityStatus !== BB_ITEM_STATUS.BORROWED ? `
              <button class="btn btn-sm btn-bb-warning" type="button" data-toggle-availability="${item.id}" data-current-status="${bbEscapeHTML(item.availabilityStatus)}">
                ${item.availabilityStatus === BB_ITEM_STATUS.AVAILABLE ? "Mark Unavailable" : "Mark Available"}
              </button>
            ` : ""}
            <button class="btn btn-sm btn-bb-danger" type="button" data-delete-item="${item.id}" ${canDelete ? "" : "disabled"} title="${canDelete ? "Delete item" : "Item has an active borrowing"}">
              <i class="bi bi-trash"></i>
            </button>
          </div>
        </div>
      </article>
    </div>
  `;
}

BB_PAGE_RENDERERS["add-item"] = bbRenderAddItemPage;
BB_PAGE_RENDERERS["my-items"] = bbRenderMyItemsPage;
