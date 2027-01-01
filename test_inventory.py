import unittest

from inventory import Inventory


class InventoryTests(unittest.TestCase):
    def setUp(self) -> None:
        self.inventory = Inventory()

    def test_unknown_product_has_no_stock(self) -> None:
        self.assertEqual(self.inventory.get_stock("rice"), 0)

    def test_additions_accumulate_for_each_product(self) -> None:
        self.inventory.add_stock("rice", 3)
        self.inventory.add_stock("beans", 8)
        self.inventory.add_stock("rice", 2)

        self.assertEqual(self.inventory.get_stock("rice"), 5)
        self.assertEqual(self.inventory.get_stock("beans"), 8)

    def test_removal_can_reduce_stock_to_zero(self) -> None:
        self.inventory.add_stock("rice", 5)
        self.inventory.remove_stock("rice", 2)
        self.assertEqual(self.inventory.get_stock("rice"), 3)

        self.inventory.remove_stock("rice", 3)
        self.assertEqual(self.inventory.get_stock("rice"), 0)

    def test_removal_above_available_stock_preserves_stock(self) -> None:
        self.inventory.add_stock("rice", 3)

        with self.assertRaisesRegex(ValueError, "Insufficient stock"):
            self.inventory.remove_stock("rice", 4)

        self.assertEqual(self.inventory.get_stock("rice"), 3)

    def test_removal_for_unknown_product_is_rejected(self) -> None:
        with self.assertRaisesRegex(ValueError, "Insufficient stock"):
            self.inventory.remove_stock("rice", 1)

        self.assertEqual(self.inventory.get_stock("rice"), 0)

    def test_invalid_quantities_preserve_stock(self) -> None:
        self.inventory.add_stock("rice", 5)

        for operation in (self.inventory.add_stock, self.inventory.remove_stock):
            for quantity in (0, -1, 1.0, 1.5, "1", True, False, None):
                with self.subTest(operation=operation.__name__, quantity=quantity):
                    with self.assertRaisesRegex(ValueError, "positive integer"):
                        operation("rice", quantity)
                    self.assertEqual(self.inventory.get_stock("rice"), 5)

    def test_inventory_instances_have_separate_stock(self) -> None:
        self.inventory.add_stock("rice", 5)

        self.assertEqual(Inventory().get_stock("rice"), 0)
