import pytest


@pytest.mark.parametrize("method", ["GET", "POST", "DELETE"])
@pytest.mark.parametrize("path", ["/api", "/api/", "/api/nope", "/api/messages", "/api/contact/", "/api/%2e%2e/x"])
def test_unknown_api_routes_are_json_404(site, method, path):
    response = site.request(method, path)
    assert (response.status_code, response.json()) == (404, {"detail": "Not Found"})


def test_index(site):
    response = site.get("/?branch=ml")
    assert (response.status_code, response.text) == (200, "<h1>index</h1>")
    assert response.headers["cache-control"] == "no-cache"


@pytest.mark.parametrize("path", ["/cv", "/docs", "/openapi.json", "/projects/typo.webp"])
def test_unknown_pages_are_404(site, path):
    assert site.get(path).status_code == 404


def test_large_files_are_compressed(site, settings):
    (settings.dist_dir / "assets" / "big.js").write_text("x" * 5000)
    response = site.get("/assets/big.js", headers={"Accept-Encoding": "gzip"})
    assert response.headers["content-encoding"] == "gzip"
    assert response.text == "x" * 5000


def test_assets(site):
    response = site.get("/assets/app.js")
    assert response.text == "app()"
    assert "immutable" in response.headers["cache-control"]
    missing = site.get("/assets/old.js")
    assert missing.status_code == 404
    assert missing.headers["cache-control"] == "no-cache"


@pytest.mark.parametrize(
    "path",
    [
        "/../secret.txt", "/%2e%2e/secret.txt", "/..%2fsecret.txt", "/assets/..%2f..%2fsecret.txt",
        "/%2e%2e%2fdata%2fmessages.db", "/..%5csecret.txt", "/link.txt", "/%00", "/" + "x" * 5000,
    ],
)
def test_traversal_never_leaves_dist(site, path):
    response = site.get(path)
    assert response.status_code in (200, 404)
    assert "SECRET" not in response.text
    assert "SQLite" not in response.text


def test_absolute_path_never_leaves_dist(site, tmp_path):
    assert "SECRET" not in site.get("/%2f" + str(tmp_path / "secret.txt").lstrip("/")).text


def test_api_works_without_a_frontend(client):
    assert client.get("/").status_code == 404
    assert client.get("/api/health").status_code == 200


@pytest.mark.parametrize("path", ["/", "/api/content", "/api/nope"])
def test_security_headers(site, path):
    headers = site.get(path).headers
    assert "script-src 'self';" in headers["content-security-policy"]
    assert headers["x-content-type-options"] == "nosniff"
    assert headers["x-frame-options"] == "DENY"
