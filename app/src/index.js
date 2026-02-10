const http = require("http");

const PORT = process.env.PORT || 3000;

// --- In-memory product catalog ---
const products = [
  { id: 1, name: "Mechanical Keyboard", category: "Electronics", price: 89.99, stock: 45 },
  { id: 2, name: "Ergonomic Mouse", category: "Electronics", price: 49.99, stock: 120 },
  { id: 3, name: "USB-C Hub", category: "Accessories", price: 34.99, stock: 200 },
  { id: 4, name: "Monitor Stand", category: "Furniture", price: 59.99, stock: 30 },
  { id: 5, name: "Desk Lamp", category: "Furniture", price: 29.99, stock: 75 },
  { id: 6, name: "Webcam HD", category: "Electronics", price: 69.99, stock: 60 },
  { id: 7, name: "Laptop Sleeve", category: "Accessories", price: 19.99, stock: 300 },
  { id: 8, name: "Wireless Charger", category: "Electronics", price: 24.99, stock: 150 },
];

let nextId = products.length + 1;

// --- Helpers ---
function jsonResponse(res, statusCode, data) {
  res.writeHead(statusCode, { "Content-Type": "application/json" });
  res.end(JSON.stringify(data));
}

function parseBody(req) {
  return new Promise((resolve, reject) => {
    const chunks = [];
    req.on("data", (chunk) => chunks.push(chunk));
    req.on("end", () => {
      try {
        resolve(chunks.length ? JSON.parse(Buffer.concat(chunks).toString()) : {});
      } catch {
        reject(new Error("Invalid JSON"));
      }
    });
    req.on("error", reject);
  });
}

function findProduct(id) {
  return products.find((p) => p.id === id);
}

// --- Route handlers ---
function handleHealthCheck(_req, res) {
  jsonResponse(res, 200, {
    status: "healthy",
    service: "product-catalog-api",
    version: process.env.APP_VERSION || "1.0.0",
    timestamp: new Date().toISOString(),
    uptime: Math.floor(process.uptime()),
  });
}

function handleListProducts(_req, res, url) {
  const category = url.searchParams.get("category");
  let filtered = products;
  if (category) {
    filtered = products.filter((p) => p.category.toLowerCase() === category.toLowerCase());
  }
  jsonResponse(res, 200, { count: filtered.length, products: filtered });
}

function handleGetProduct(_req, res, _url, id) {
  const product = findProduct(id);
  if (!product) return jsonResponse(res, 404, { error: "Product not found" });
  jsonResponse(res, 200, product);
}

async function handleCreateProduct(req, res) {
  const body = await parseBody(req);
  const { name, category, price, stock } = body;

  if (!name || !category || price == null) {
    return jsonResponse(res, 400, { error: "Missing required fields: name, category, price" });
  }

  const product = { id: nextId++, name, category, price: Number(price), stock: Number(stock) || 0 };
  products.push(product);
  jsonResponse(res, 201, product);
}

async function handleUpdateProduct(req, res, _url, id) {
  const product = findProduct(id);
  if (!product) return jsonResponse(res, 404, { error: "Product not found" });

  const body = await parseBody(req);
  if (body.name) product.name = body.name;
  if (body.category) product.category = body.category;
  if (body.price != null) product.price = Number(body.price);
  if (body.stock != null) product.stock = Number(body.stock);

  jsonResponse(res, 200, product);
}

function handleDeleteProduct(_req, res, _url, id) {
  const index = products.findIndex((p) => p.id === id);
  if (index === -1) return jsonResponse(res, 404, { error: "Product not found" });

  const deleted = products.splice(index, 1)[0];
  jsonResponse(res, 200, { message: "Product deleted", product: deleted });
}

// --- Router ---
async function router(req, res) {
  const url = new URL(req.url, `http://${req.headers.host}`);
  const method = req.method;
  const path = url.pathname;

  // Health check
  if (path === "/health" && method === "GET") {
    return handleHealthCheck(req, res);
  }

  // Root
  if (path === "/" && method === "GET") {
    return jsonResponse(res, 200, {
      service: "Product Catalog API",
      version: process.env.APP_VERSION || "1.0.0",
      endpoints: [
        "GET  /health",
        "GET  /products",
        "GET  /products/:id",
        "POST /products",
        "PUT  /products/:id",
        "DELETE /products/:id",
      ],
    });
  }

  // Products CRUD
  const productMatch = path.match(/^\/products\/(\d+)$/);
  const productId = productMatch ? parseInt(productMatch[1], 10) : null;

  if (path === "/products" && method === "GET") return handleListProducts(req, res, url);
  if (path === "/products" && method === "POST") return handleCreateProduct(req, res);
  if (productId && method === "GET") return handleGetProduct(req, res, url, productId);
  if (productId && method === "PUT") return handleUpdateProduct(req, res, url, productId);
  if (productId && method === "DELETE") return handleDeleteProduct(req, res, url, productId);

  jsonResponse(res, 404, { error: "Not found" });
}

// --- Server with graceful shutdown ---
const server = http.createServer(async (req, res) => {
  try {
    await router(req, res);
  } catch (err) {
    console.error(`[ERROR] ${req.method} ${req.url}:`, err.message);
    jsonResponse(res, err.message === "Invalid JSON" ? 400 : 500, { error: err.message });
  }
});

server.listen(PORT, () => {
  console.log(`Product Catalog API running on port ${PORT}`);
  console.log(`Health check: http://localhost:${PORT}/health`);
});

// --- Graceful shutdown ---
let shuttingDown = false;

function shutdown(signal) {
  if (shuttingDown) return;
  shuttingDown = true;
  console.log(`\n${signal} received. Starting graceful shutdown...`);

  // Stop accepting new connections
  server.close(() => {
    console.log("All connections closed. Exiting.");
    process.exit(0);
  });

  // Force exit after 10 seconds if connections don't close
  setTimeout(() => {
    console.error("Forced shutdown after timeout.");
    process.exit(1);
  }, 10000);
}

process.on("SIGTERM", () => shutdown("SIGTERM"));
process.on("SIGINT", () => shutdown("SIGINT"));
