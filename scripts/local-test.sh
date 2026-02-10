#!/usr/bin/env bash
# Build and test the Docker container locally
set -euo pipefail

BASE_URL="http://localhost:3000"
PASSED=0
FAILED=0

# --- Build and start ---
echo "Building Docker image..."
docker compose build

echo "Starting container..."
docker compose up -d

echo "Waiting for container to be healthy..."
sleep 3

for i in $(seq 1 10); do
  if curl -sf "$BASE_URL/health" > /dev/null 2>&1; then
    echo "Container is healthy!"
    break
  fi
  if [ "$i" -eq 10 ]; then
    echo "ERROR: Container failed to become healthy"
    docker compose logs
    docker compose down
    exit 1
  fi
  sleep 2
done

# --- Test helper ---
test_endpoint() {
  local method="$1"
  local path="$2"
  local expected_status="$3"
  local description="$4"
  local data="${5:-}"

  if [ -n "$data" ]; then
    actual_status=$(curl -sf -o /dev/null -w "%{http_code}" -X "$method" \
      -H "Content-Type: application/json" -d "$data" "${BASE_URL}${path}")
  else
    actual_status=$(curl -sf -o /dev/null -w "%{http_code}" -X "$method" "${BASE_URL}${path}" || \
      curl -o /dev/null -w "%{http_code}" -X "$method" "${BASE_URL}${path}")
  fi

  if [ "$actual_status" = "$expected_status" ]; then
    echo "  PASS  $description (HTTP $actual_status)"
    PASSED=$((PASSED + 1))
  else
    echo "  FAIL  $description (expected $expected_status, got $actual_status)"
    FAILED=$((FAILED + 1))
  fi
}

# --- Run tests ---
echo ""
echo "Running API tests..."
echo "-------------------------------------------"

test_endpoint GET "/" 200 "Root endpoint"
test_endpoint GET "/health" 200 "Health check"
test_endpoint GET "/products" 200 "List products"
test_endpoint GET "/products?category=Electronics" 200 "Filter by category"
test_endpoint GET "/products/1" 200 "Get product by ID"
test_endpoint GET "/products/9999" 404 "Get non-existent product"
test_endpoint POST "/products" 201 "Create product" '{"name":"Test","category":"Test","price":9.99}'
test_endpoint POST "/products" 400 "Create product (missing fields)" '{"name":"Incomplete"}'
test_endpoint GET "/unknown" 404 "Unknown route"

echo "-------------------------------------------"
echo "Results: $PASSED passed, $FAILED failed"
echo ""

# --- Cleanup ---
echo "Stopping container..."
docker compose down

if [ "$FAILED" -gt 0 ]; then
  echo "Some tests failed!"
  exit 1
fi

echo "All tests passed!"
