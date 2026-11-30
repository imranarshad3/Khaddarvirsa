import urllib.request
import urllib.parse
import ssl
import json
import time
import re
import socket

BASE = "https://khaddarvirsa.store"
CTX = ssl.create_default_context()
CTX.check_hostname = False
CTX.verify_mode = ssl.CERT_NONE

HEADERS = {
    "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/122.0.0.0 Safari/537.36"
}

def fetch(path, method="GET", data=None, extra_headers=None):
    url = f"{BASE}{path}" if path.startswith("/") else path
    req_headers = HEADERS.copy()
    if extra_headers:
        req_headers.update(extra_headers)
    req = urllib.request.Request(url, data=data, headers=req_headers, method=method)
    start = time.time()
    try:
        with urllib.request.urlopen(req, timeout=15, context=CTX) as r:
            dur = time.time() - start
            body = r.read()
            return {
                "ok": True,
                "status": r.getcode(),
                "time": round(dur, 3),
                "headers": dict(r.headers),
                "body": body.decode("utf-8", errors="ignore"),
                "bytes": len(body),
                "url": r.geturl()
            }
    except urllib.error.HTTPError as e:
        dur = time.time() - start
        body = e.read()
        return {
            "ok": False,
            "status": e.code,
            "time": round(dur, 3),
            "headers": dict(e.headers),
            "body": body.decode("utf-8", errors="ignore"),
            "bytes": len(body),
            "url": e.geturl()
        }
    except Exception as e:
        dur = time.time() - start
        return {
            "ok": False,
            "status": 0,
            "time": round(dur, 3),
            "headers": {},
            "body": str(e),
            "bytes": 0,
            "url": url
        }

results = {}

# 1. SSL & Domain
print("--- 1. Testing SSL & Certificate ---")
try:
    hostname = "khaddarvirsa.store"
    s_sock = socket.create_connection((hostname, 443), timeout=10)
    ssock = CTX.wrap_socket(s_sock, server_hostname=hostname)
    cert = ssock.getpeercert(binary_form=False)
    # Binary parse fallback if empty
    print("Cert connected successfully.")
except Exception as e:
    print(f"Cert error: {e}")

# 2. Homepage & Performance
print("\n--- 2. Testing Homepage & Performance ---")
hp = fetch("/")
print(f"Homepage status: {hp['status']}, Time: {hp['time']}s, Size: {hp['bytes']} bytes")
results["homepage"] = {"status": hp["status"], "time": hp["time"], "size": hp["bytes"]}

# 3. Policy & Trust Pages
pages_to_check = [
    "/about-us",
    "/contact",
    "/faq",
    "/return-policy",
    "/terms",
    "/privacy-policy",
    "/shipping-policy",
    "/track-order",
    "/today-sale",
    "/cart-detail",
    "/checkout",
    "/search?q=Khaddi",
    "/search?q=Winter",
    "/main-category/winter-khaddar",
    "/product-category/cotton-khaddi",
    "/product-category/winter-collection-1850",
    "/product-category/winter-collection-2800"
]

print("\n--- 3. Testing Policy & Navigation Routes ---")
results["pages"] = {}
for p in pages_to_check:
    res = fetch(p)
    # Check body for 'coming soon' or empty body or title
    is_coming_soon = "coming soon" in res["body"].lower()
    has_contact = "whatsapp" in res["body"].lower() or "0342" in res["body"] or "info@" in res["body"]
    # extract title tag
    m = re.search(r"<title>(.*?)</title>", res["body"], re.IGNORECASE)
    title = m.group(1) if m else "No Title"
    print(f"{p:35} -> HTTP {res['status']} | {res['time']}s | Title: {title[:40]} | Coming soon: {is_coming_soon}")
    results["pages"][p] = {
        "status": res["status"],
        "time": res["time"],
        "title": title,
        "is_coming_soon": is_coming_soon,
        "body_preview": res["body"][:300]
    }

# 4. Product Pages Integrity (KK-626, KV-508, KV-112, etc.)
print("\n--- 4. Testing Product Pages Integrity ---")
# Let us find products from homepage or product category
cat_res = fetch("/product-category/cotton-khaddi")
prod_links = re.findall(r'href=["\'](/product/[^"\']+)["\']', cat_res["body"])
prod_links = list(dict.fromkeys(prod_links))
print(f"Found {len(prod_links)} product links in cotton-khaddi: {prod_links[:6]}")

# Also check specific user mentions: KK-626, KV-508, KV-112, etc.
test_products = prod_links[:6]
# Let us also test search for KK-626, KV-508, KV-112
for query in ["KK-626", "KV-508", "KV-112", "626", "508"]:
    s_res = fetch(f"/search?q={query}")
    matches = re.findall(r'href=["\'](/product/[^"\']+)["\']', s_res["body"])
    print(f"Search '{query}' returned {len(matches)} links: {matches[:3]}")
    for m in matches[:2]:
        if m not in test_products:
            test_products.append(m)

print(f"\nEvaluating {len(test_products)} products:")
results["products"] = {}
for p_url in test_products:
    p_res = fetch(p_url)
    # extract title, price, image, code, sale badge
    m_title = re.search(r'<h1[^>]*>(.*?)</h1>', p_res["body"], re.DOTALL)
    title = re.sub(r'<[^>]+>', '', m_title.group(1)).strip() if m_title else "N/A"
    
    # images
    imgs = re.findall(r'<img[^>]+src=["\']([^"\']+)["\']', p_res["body"])
    prod_imgs = [img for img in imgs if "vercel-storage" in img or "uploads" in img or "product" in img]
    
    # check if images load without 404
    img_statuses = {}
    for img in prod_imgs[:2]:
        img_res = fetch(img)
        img_statuses[img] = {"status": img_res["status"], "size": img_res["bytes"]}
    
    # check price
    prices = re.findall(r'Rs\s*([0-9,]+)', p_res["body"])
    
    # check sale badge / discount
    has_sale = "sale" in p_res["body"].lower() or "off" in p_res["body"].lower()
    
    print(f"Product {p_url}:")
    print(f"  Title: {title}")
    print(f"  Prices found: {prices[:4]}")
    print(f"  Images: {img_statuses}")
    print(f"  Sale badge: {has_sale}")
    results["products"][p_url] = {
        "status": p_res["status"],
        "title": title,
        "prices": prices[:4],
        "images": img_statuses,
        "has_sale": has_sale
    }

# 5. Check Cart & Shipping Logic API
print("\n--- 5. Checking Shipping and Cart API ---")
# Let us inspect the Next.js server actions or quoteCart
# Save full results to json
with open("scripts/audit_output.json", "w") as f:
    json.dump(results, f, indent=2)

print("\nAudit part 1 complete. Saved to scripts/audit_output.json")
