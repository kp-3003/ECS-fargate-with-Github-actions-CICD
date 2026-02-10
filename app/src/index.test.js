const { describe, it, before, after } = require("node:test");
const assert = require("node:assert");

const BASE = "http://localhost:3000";

let server;

before(async () => {
  // Start server by requiring the app
  process.env.PORT = "3000";
  server = require("./index");
  // Give server time to start
  await new Promise((r) => setTimeout(r, 500));
});

after(() => {
  process.kill(process.pid, "SIGTERM");
});

describe("Product Catalog API", () => {
  it("GET / returns service info", async () => {
    const res = await fetch(BASE + "/");
    assert.strictEqual(res.status, 200);
    const data = await res.json();
    assert.strictEqual(data.service, "Product Catalog API");
    assert.ok(data.endpoints.length > 0);
  });

  it("GET /health returns healthy status", async () => {
    const res = await fetch(BASE + "/health");
    assert.strictEqual(res.status, 200);
    const data = await res.json();
    assert.strictEqual(data.status, "healthy");
    assert.ok(data.uptime >= 0);
  });

  it("GET /products returns product list", async () => {
    const res = await fetch(BASE + "/products");
    assert.strictEqual(res.status, 200);
    const data = await res.json();
    assert.ok(data.count > 0);
    assert.ok(Array.isArray(data.products));
  });

  it("GET /products?category=Electronics filters by category", async () => {
    const res = await fetch(BASE + "/products?category=Electronics");
    const data = await res.json();
    assert.ok(data.products.every((p) => p.category === "Electronics"));
  });

  it("GET /products/1 returns a single product", async () => {
    const res = await fetch(BASE + "/products/1");
    assert.strictEqual(res.status, 200);
    const data = await res.json();
    assert.strictEqual(data.id, 1);
    assert.ok(data.name);
  });

  it("GET /products/9999 returns 404", async () => {
    const res = await fetch(BASE + "/products/9999");
    assert.strictEqual(res.status, 404);
  });

  it("POST /products creates a new product", async () => {
    const res = await fetch(BASE + "/products", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ name: "Test Item", category: "Test", price: 9.99, stock: 10 }),
    });
    assert.strictEqual(res.status, 201);
    const data = await res.json();
    assert.strictEqual(data.name, "Test Item");
    assert.ok(data.id);
  });

  it("POST /products with missing fields returns 400", async () => {
    const res = await fetch(BASE + "/products", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ name: "Incomplete" }),
    });
    assert.strictEqual(res.status, 400);
  });

  it("GET /unknown returns 404", async () => {
    const res = await fetch(BASE + "/unknown");
    assert.strictEqual(res.status, 404);
  });
});
