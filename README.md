# Meal Manager

A project for planning meals.

## Inventory proof of concept

This disposable prototype keeps stock by product identifier in memory for the
lifetime of each `Inventory` instance. It uses Python 3.12 and requires no
external dependencies.

From the repository root, start an interactive session with `python3.12 -B`:

```python
>>> from inventory import Inventory
>>> inventory = Inventory()
>>> inventory.add_stock("rice", 5)
>>> inventory.get_stock("rice")
5
>>> inventory.remove_stock("rice", 2)
>>> inventory.get_stock("rice")
3

```

Queries for unknown products return zero. Additions and removals require positive
integers. Invalid quantities and removals that exceed available stock raise
`ValueError` and leave stock unchanged.

## Run the tests

From the repository root, run:

```sh
python3.12 -B -m unittest discover -v
```
