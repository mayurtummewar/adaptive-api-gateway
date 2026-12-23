from decimal import Decimal
from uuid import uuid4

import pytest
from sqlalchemy import func, select

from app import SEED_PRODUCTS, seed_products
from models import Product


@pytest.fixture
def catalog_products(db):
    marker = uuid4().hex
    products = [
        Product(
            name=f"Small Pouch {marker}",
            brand="Acme",
            description="Carry gear",
            price=Decimal("10.00"),
            category=f"Bags-{marker}",
            stock_quantity=5,
        ),
        Product(
            name=f"Travel Case {marker}",
            brand=f"Canvas-{marker}",
            description="Carry gear",
            price=Decimal("20.00"),
            category=f"Bags-{marker}",
            stock_quantity=5,
        ),
        Product(
            name=f"Desk Lamp {marker}",
            brand="Acme",
            description="Task lighting",
            price=Decimal("30.00"),
            category=f"Home-{marker}",
            stock_quantity=5,
        ),
    ]
    db.add_all(products)
    db.commit()
    try:
        yield marker, products
    finally:
        for product in products:
            db.delete(product)
        db.commit()


def test_products_search_filters_and_paginate(client, catalog_products):
    marker, products = catalog_products
    response = client.get(
        "/products",
        params={
            "search": marker,
            "category": products[0].category,
            "min_price": "15",
            "max_price": "25",
        },
    )

    assert response.status_code == 200
    data = response.json()
    assert data["total"] == 1
    assert data["page"] == 1
    assert data["page_size"] == 12
    assert data["total_pages"] == 1
    assert [item["id"] for item in data["items"]] == [products[1].id]


def test_products_sort_and_paginate_search_results(client, catalog_products):
    marker, products = catalog_products

    first_page = client.get(
        "/products",
        params={"search": marker, "page_size": 2, "sort": "price-desc"},
    )
    second_page = client.get(
        "/products",
        params={"search": marker, "page": 2, "page_size": 2, "sort": "price-desc"},
    )

    assert first_page.status_code == second_page.status_code == 200
    assert first_page.json()["total"] == 3
    assert first_page.json()["total_pages"] == 2
    assert [item["id"] for item in first_page.json()["items"]] == [
        products[2].id,
        products[1].id,
    ]
    assert [item["id"] for item in second_page.json()["items"]] == [products[0].id]


def test_products_search_matches_brand_and_description(client, catalog_products):
    marker, products = catalog_products

    brand_response = client.get("/products", params={"search": f"Canvas-{marker}"})
    description_response = client.get("/products", params={"search": "CARRY GEAR"})

    assert brand_response.status_code == description_response.status_code == 200
    assert [item["id"] for item in brand_response.json()["items"]] == [products[1].id]
    assert {item["id"] for item in description_response.json()["items"]} == {
        products[0].id,
        products[1].id,
    }


def test_product_facets_include_all_categories_and_price_bounds(client, catalog_products):
    _, products = catalog_products

    response = client.get("/products/facets")

    assert response.status_code == 200
    facets = response.json()
    assert products[0].category in facets["categories"]
    assert products[2].category in facets["categories"]
    assert Decimal(facets["min_price"]) <= Decimal("10.00")
    assert Decimal(facets["max_price"]) >= Decimal("30.00")


def test_products_reject_inverted_price_bounds(client):
    response = client.get("/products", params={"min_price": "20", "max_price": "10"})

    assert response.status_code == 422
    assert response.json()["detail"] == "min_price must not exceed max_price"


def test_seed_products_are_idempotent(db):
    seed_products(db)
    seed_products(db)

    for product in SEED_PRODUCTS:
        count = db.scalar(
            select(func.count(Product.id)).where(Product.name == product["name"])
        )
        assert count == 1
