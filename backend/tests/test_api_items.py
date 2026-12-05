def test_create_list_get_update_delete_item(client, make_user, make_item, category):
    owner = make_user("Owner")
    item = make_item(owner)
    assert item["owner"]["id"] == owner["id"]
    assert item["category"]["slug"] == "tools"

    listing = client.get("/api/items").json()
    assert listing["total"] == 1

    res = client.patch(
        f"/api/items/{item['id']}", json={"title": "Hammer drill"}, headers=owner["headers"]
    )
    assert res.status_code == 200 and res.json()["title"] == "Hammer drill"

    assert client.delete(f"/api/items/{item['id']}", headers=owner["headers"]).status_code == 204
    assert client.get(f"/api/items/{item['id']}").status_code == 404


def test_search_filter_and_pagination(client, make_user, make_item):
    owner = make_user()
    make_item(owner, title="Garden hose")
    make_item(owner, title="Tent", description="4 person dome")
    make_item(owner, title="Ladder", is_available=False)

    assert client.get("/api/items", params={"q": "dome"}).json()["total"] == 1
    assert client.get("/api/items", params={"available": True}).json()["total"] == 2
    assert client.get("/api/items", params={"category": "tools"}).json()["total"] == 3
    assert client.get("/api/items", params={"category": "nope"}).json()["total"] == 0
    page = client.get("/api/items", params={"size": 2, "page": 2}).json()
    assert page["total"] == 3 and len(page["items"]) == 1


def test_only_owner_can_modify(client, make_user, make_item):
    owner, stranger = make_user(), make_user()
    item = make_item(owner)
    url = f"/api/items/{item['id']}"
    assert client.patch(url, json={"title": "Mine"}, headers=stranger["headers"]).status_code == 403
    assert client.delete(url, headers=stranger["headers"]).status_code == 403


def test_unknown_category_rejected(client, make_user, category):
    owner = make_user()
    res = client.post(
        "/api/items",
        json={"title": "Thing", "category_id": 999},
        headers=owner["headers"],
    )
    assert res.status_code == 422


def test_cannot_delete_item_with_open_loans(client, make_user, make_item, dates):
    owner, borrower = make_user(), make_user()
    item = make_item(owner)
    client.post("/api/loans", json={"item_id": item["id"], **dates()}, headers=borrower["headers"])
    res = client.delete(f"/api/items/{item['id']}", headers=owner["headers"])
    assert res.status_code == 409


def test_categories_include_counts(client, make_user, make_item):
    make_item(make_user())
    cats = client.get("/api/categories").json()
    assert cats == [{"id": 1, "name": "Tools", "slug": "tools", "icon": "🔧", "item_count": 1}]
