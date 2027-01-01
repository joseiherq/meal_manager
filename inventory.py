"""In-memory stock for the inventory proof of concept."""

from threading import Lock


class Inventory:
    def __init__(self) -> None:
        self._stock: dict[str, int] = {}
        self._lock = Lock()

    def add_stock(self, product_id: str, quantity: int) -> None:
        _validate_quantity(quantity)
        with self._lock:
            self._stock[product_id] = self._stock.get(product_id, 0) + quantity

    def get_stock(self, product_id: str) -> int:
        with self._lock:
            return self._stock.get(product_id, 0)

    def remove_stock(self, product_id: str, quantity: int) -> None:
        _validate_quantity(quantity)
        with self._lock:
            available = self._stock.get(product_id, 0)
            if quantity > available:
                raise ValueError("Insufficient stock.")
            self._stock[product_id] = available - quantity


def _validate_quantity(quantity: int) -> None:
    if type(quantity) is not int or quantity <= 0:
        raise ValueError("Quantity must be a positive integer.")
