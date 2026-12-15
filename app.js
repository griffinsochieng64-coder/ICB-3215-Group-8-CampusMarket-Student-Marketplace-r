
"use strict";

const STORAGE = {
  listings: "campusMarket_userListings",
  wishlist: "campusMarket_wishlist"
};

function readStorage(key) {
  try {
    const value = JSON.parse(localStorage.getItem(key));
    return Array.isArray(value) ? value : [];
  } catch {
    return [];
  }
}

function writeStorage(key, value) {
  localStorage.setItem(key, JSON.stringify(value));
}

function escapeHTML(value) {
  return String(value ?? "").replace(/[&<>"']/g, char => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#039;"
  })[char]);
}

function money(value) {
  return "KSh " + Number(value).toLocaleString("en-KE");
}

function setupNavigation() {
  const toggle = document.getElementById("menuToggle");
  const nav = document.getElementById("mainNav");

  if (toggle && nav) {
    toggle.addEventListener("click", () => {
      nav.classList.toggle("open");
    });
  }
}

async function loadProducts() {
  const response = await fetch("./data.json", {
    cache: "no-store"
  });

  if (!response.ok) {
    throw new Error("Could not load data.json. HTTP " + response.status);
  }

  const data = await response.json();

  if (!Array.isArray(data)) {
    throw new Error("data.json must contain a JSON array.");
  }

  const userItems = readStorage(STORAGE.listings);

  return [...userItems, ...data];
}

function createProductCard(product, wishlist) {
  const saved = wishlist.includes(String(product.id));
  const phone = String(product.phone || "").replace(/[^0-9+]/g, "");

  return `
    <article class="product-card">
      <div class="product-visual">
        <span class="category-tag">${escapeHTML(product.category)}</span>
        <span>${escapeHTML(product.icon || "🛍️")}</span>

        <button type="button"
          class="heart-button ${saved ? "saved" : ""}"
          data-wishlist="${escapeHTML(product.id)}"
          aria-label="Toggle wishlist">
          ${saved ? "♥" : "♡"}
        </button>
      </div>

      <div class="product-info">
        <h3>${escapeHTML(product.name)}</h3>
        <p class="product-description">
          ${escapeHTML(product.description)}
        </p>
        <span class="product-price">${money(product.price)}</span>
        <p class="seller-name">
          Seller: ${escapeHTML(product.seller || "Student Seller")}
        </p>
        ${phone ? `
          <a class="contact-link" href="tel:${escapeHTML(phone)}">
            Contact Seller
          </a>
        ` : ""}
      </div>
    </article>
  `;
}

function attachWishlistEvents(container, rerender) {
  container.querySelectorAll("[data-wishlist]").forEach(button => {
    button.addEventListener("click", () => {
      const id = button.dataset.wishlist;
      let saved = readStorage(STORAGE.wishlist);

      saved = saved.includes(id)
        ? saved.filter(item => item !== id)
        : [...saved, id];

      writeStorage(STORAGE.wishlist, saved);
      updateWishlistCount();
      rerender();
    });
  });
}

function updateWishlistCount() {
  const counter = document.getElementById("wishlistCount");

  if (counter) {
    counter.textContent = readStorage(STORAGE.wishlist).length;
  }
}

function initMarketplace(products) {
  const grid = document.getElementById("productGrid");
  const search = document.getElementById("searchInput");
  const category = document.getElementById("categoryFilter");
  const price = document.getElementById("priceFilter");
  const clear = document.getElementById("clearFilters");
  const total = document.getElementById("resultTotal");
  const empty = document.getElementById("emptyState");

  function render() {
    const term = search.value.trim().toLowerCase();
    const selectedCategory = category.value;
    const maxPrice = price.value === "all"
      ? Infinity
      : Number(price.value);

    const filtered = products.filter(item => {
      const searchable =
        `${item.name} ${item.category} ${item.description}`.toLowerCase();

      return searchable.includes(term) &&
        (selectedCategory === "all" ||
         item.category === selectedCategory) &&
        Number(item.price) <= maxPrice;
    });

    const wishlist = readStorage(STORAGE.wishlist);

    grid.innerHTML = filtered
      .map(item => createProductCard(item, wishlist))
      .join("");

    total.textContent = `${filtered.length} products found`;

    empty.classList.toggle("hidden", filtered.length > 0);

    attachWishlistEvents(grid, render);
  }

  search.addEventListener("input", render);
  category.addEventListener("change", render);
  price.addEventListener("change", render);

  clear.addEventListener("click", () => {
    search.value = "";
    category.value = "all";
    price.value = "all";
    render();
  });

  render();
}

function initSellForm() {
  const form = document.getElementById("sellForm");
  if (!form) return;

  form.addEventListener("submit", event => {
    event.preventDefault();

    const name = document.getElementById("itemName").value.trim();
    const category = document.getElementById("itemCategory").value;
    const price = Number(document.getElementById("itemPrice").value);
    const description = document.getElementById("itemDescription").value.trim();
    const seller = document.getElementById("sellerName").value.trim();
    const phone = document.getElementById("sellerPhone").value.trim();

    const phoneClean = phone.replace(/[\s-]/g, "");

    if (!name || !category || !Number.isFinite(price) || price <= 0 ||
        !description || !seller ||
        !/^(\+254|0)?[17]\d{8}$/.test(phoneClean)) {
      alert("Please complete all fields with valid information.");
      return;
    }

    const icons = {
      "Electronics": "💻",
      "Books & Notes": "📚",
      "Furniture": "🪑",
      "Clothing": "👕",
      "Hostel Essentials": "🧺",
      "Other": "🛍️"
    };

    const listing = {
      id: "user-" + Date.now(),
      name,
      category,
      price,
      description,
      seller,
      phone: phoneClean,
      icon: icons[category] || "🛍️"
    };

    const listings = readStorage(STORAGE.listings);
    listings.unshift(listing);
    writeStorage(STORAGE.listings, listings);

    form.reset();

    const success = document.getElementById("formSuccess");
    if (success) {
      success.classList.remove("hidden");
      success.textContent = "Your product has been added successfully!";
    }
  });
}

async function initWishlist() {
  const grid = document.getElementById("wishlistGrid");
  const empty = document.getElementById("wishlistEmpty");

  if (!grid) return;

  try {
    const products = await loadProducts();

    function render() {
      const saved = readStorage(STORAGE.wishlist);
      const selected = products.filter(item =>
        saved.includes(String(item.id))
      );

      grid.innerHTML = selected
        .map(item => createProductCard(item, saved))
        .join("");

      empty.classList.toggle("hidden", selected.length > 0);

      attachWishlistEvents(grid, render);
    }

    render();
  } catch (error) {
    grid.textContent = "Could not load wishlist: " + error.message;
  }
}

document.addEventListener("DOMContentLoaded", async () => {
  setupNavigation();
  updateWishlistCount();

  const page = document.body.dataset.page;

  if (page === "sell") {
    initSellForm();
  }

  if (page === "market") {
    const grid = document.getElementById("productGrid");

    try {
      const products = await loadProducts();
      initMarketplace(products);
    } catch (error) {
      grid.textContent = "Items could not be loaded: " + error.message;
      console.error(error);
    }
  }

  if (page === "wishlist") {
    initWishlist();
  }
});
