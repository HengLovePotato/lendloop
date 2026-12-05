def test_full_borrowing_flow_with_reviews(client, make_user, make_item, dates):
    owner, borrower = make_user("Owner"), make_user("Borrower")
    item = make_item(owner)

    res = client.post(
        "/api/loans",
        json={"item_id": item["id"], "message": "Shelves!", **dates(1, 2)},
        headers=borrower["headers"],
    )
    assert res.status_code == 201, res.text
    loan = res.json()
    assert loan["status"] == "requested" and loan["item"]["owner"]["id"] == owner["id"]

    # Owner sees it as a pending request.
    lender_view = client.get("/api/loans", params={"role": "lender"}, headers=owner["headers"])
    assert [ln["id"] for ln in lender_view.json()] == [loan["id"]]
    dash = client.get("/api/dashboard", headers=owner["headers"]).json()
    assert dash["pending_requests_to_me"] == 1

    for action, status in [("approve", "approved"), ("pickup", "active"), ("return", "returned")]:
        res = client.post(f"/api/loans/{loan['id']}/{action}", headers=owner["headers"])
        assert res.status_code == 200, res.text
        assert res.json()["status"] == status

    avail = client.get(f"/api/items/{item['id']}/availability").json()
    assert avail == []

    res = client.post(
        f"/api/loans/{loan['id']}/reviews",
        json={"rating": 5, "comment": "Great"},
        headers=borrower["headers"],
    )
    assert res.status_code == 201
    assert res.json()["reviewee"]["id"] == owner["id"]
    again = client.post(
        f"/api/loans/{loan['id']}/reviews", json={"rating": 4}, headers=borrower["headers"]
    )
    assert again.status_code == 409

    profile = client.get(f"/api/users/{owner['id']}").json()
    assert profile["average_rating"] == 5.0 and profile["review_count"] == 1
    reviews = client.get(f"/api/users/{owner['id']}/reviews").json()
    assert reviews[0]["comment"] == "Great"

    detail = client.get(f"/api/loans/{loan['id']}", headers=borrower["headers"]).json()
    assert detail["reviewed_by_me"] is True


def test_availability_lists_approved_ranges(client, make_user, make_item, dates):
    owner, borrower = make_user(), make_user()
    item = make_item(owner)
    loan = client.post(
        "/api/loans", json={"item_id": item["id"], **dates(3, 2)}, headers=borrower["headers"]
    ).json()
    client.post(f"/api/loans/{loan['id']}/approve", headers=owner["headers"])
    avail = client.get(f"/api/items/{item['id']}/availability").json()
    assert avail == [{**dates(3, 2), "status": "approved"}]


def test_business_rule_errors_map_to_http(client, make_user, make_item, dates):
    owner, borrower = make_user(), make_user()
    item = make_item(owner, max_loan_days=2)
    own = client.post(
        "/api/loans", json={"item_id": item["id"], **dates()}, headers=owner["headers"]
    )
    assert own.status_code == 400
    too_long = client.post(
        "/api/loans", json={"item_id": item["id"], **dates(1, 5)}, headers=borrower["headers"]
    )
    assert too_long.status_code == 400 and "up to 2 days" in too_long.json()["detail"]
    reversed_dates = client.post(
        "/api/loans",
        json={"item_id": item["id"], "start_date": "2030-01-05", "end_date": "2030-01-01"},
        headers=borrower["headers"],
    )
    assert reversed_dates.status_code == 422
    missing = client.post(
        "/api/loans", json={"item_id": 999, **dates()}, headers=borrower["headers"]
    )
    assert missing.status_code == 404


def test_loans_are_private_to_participants(client, make_user, make_item, dates):
    owner, borrower, stranger = make_user(), make_user(), make_user()
    item = make_item(owner)
    loan = client.post(
        "/api/loans", json={"item_id": item["id"], **dates()}, headers=borrower["headers"]
    ).json()
    assert client.get(f"/api/loans/{loan['id']}", headers=stranger["headers"]).status_code == 404
    assert (
        client.post(f"/api/loans/{loan['id']}/approve", headers=stranger["headers"]).status_code
        == 404
    )
    assert client.get("/api/loans", headers=stranger["headers"]).json() == []


def test_borrower_cannot_approve_and_unknown_action(client, make_user, make_item, dates):
    owner, borrower = make_user(), make_user()
    item = make_item(owner)
    loan = client.post(
        "/api/loans", json={"item_id": item["id"], **dates()}, headers=borrower["headers"]
    ).json()
    assert (
        client.post(f"/api/loans/{loan['id']}/approve", headers=borrower["headers"]).status_code
        == 403
    )
    assert (
        client.post(f"/api/loans/{loan['id']}/explode", headers=owner["headers"]).status_code == 422
    )
    res = client.post(f"/api/loans/{loan['id']}/cancel", headers=borrower["headers"])
    assert res.json()["status"] == "cancelled"
    filtered = client.get(
        "/api/loans",
        params={"status": "cancelled", "role": "borrower"},
        headers=borrower["headers"],
    ).json()
    assert len(filtered) == 1


def test_review_requires_returned_loan(client, make_user, make_item, dates):
    owner, borrower = make_user(), make_user()
    item = make_item(owner)
    loan = client.post(
        "/api/loans", json={"item_id": item["id"], **dates()}, headers=borrower["headers"]
    ).json()
    res = client.post(
        f"/api/loans/{loan['id']}/reviews", json={"rating": 5}, headers=borrower["headers"]
    )
    assert res.status_code == 409
