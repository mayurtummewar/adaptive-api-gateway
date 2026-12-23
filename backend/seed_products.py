"""One-time, safe-to-rerun catalog bootstrap for PostgreSQL."""

import argparse

from sqlalchemy import select
from sqlalchemy.orm import Session

from database import engine, init_schema
from models import Product
from seed_data import SEED_PRODUCTS


def seed_products(update_images: bool = False) -> tuple[int, int, int]:
    """Insert missing seed products and normalize legacy demo placeholders.

    Existing real catalog rows are left alone, so edits made in PostgreSQL
    remain the source of truth on later runs.
    """
    init_schema()
    inserted = 0
    normalized = 0
    images_updated = 0
    with Session(engine) as db:
        products = list(db.scalars(select(Product).order_by(Product.id)))
        seed_by_name = {seed["name"]: seed for seed in SEED_PRODUCTS}
        for product in products:
            legacy_name = product.name
            if legacy_name == "Gateway Demo Jacket":
                seed = seed_by_name["Lightweight Utility Jacket"]
                for field, value in seed.items():
                    setattr(product, field, value)
                normalized += 1
            elif legacy_name == "Silhouette Seed":
                seed = seed_by_name["Minimalist Desk Clock"]
                for field, value in seed.items():
                    setattr(product, field, value)
                normalized += 1

        used_names = {
            product.name
            for product in products
            if "pagination" not in product.name.lower() and product.name in seed_by_name
        }
        pagination_rows = sorted(
            (product for product in products if "pagination" in product.name.lower()),
            key=lambda product: product.id,
        )
        for product in pagination_rows:
            seed = next((item for item in SEED_PRODUCTS if item["name"] not in used_names), None)
            if seed is None:
                continue
            for field, value in seed.items():
                setattr(product, field, value)
            used_names.add(seed["name"])
            normalized += 1

        db.flush()
        for seed in SEED_PRODUCTS:
            product = next((item for item in products if item.name == seed["name"]), None)
            if product is None:
                product = Product(**seed)
                db.add(product)
                products.append(product)
                inserted += 1
            elif update_images and product.image_url != seed["image_url"]:
                product.image_url = seed["image_url"]
                images_updated += 1
        db.commit()

    return inserted, normalized, images_updated


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description="Bootstrap the PostgreSQL product catalog")
    parser.add_argument(
        "--update-images",
        action="store_true",
        help="also apply image_url values from seed_data.py to existing seeded products",
    )
    args = parser.parse_args()
    inserted_count, normalized_count, images_updated_count = seed_products(args.update_images)
    print(
        f"Catalog bootstrap complete: {inserted_count} inserted, "
        f"{normalized_count} legacy products normalized, "
        f"{images_updated_count} images updated."
    )
