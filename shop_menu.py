"""Items and prices from the dalgom coffee menu board and owner-approved additions."""

MENU_GROUPS = (
    ("Cà phê", (
        ("Iced Americano", 45), ("Peach Americano", 50), ("Coco Americano", 50),
        ("Cu Latte", 55), ("Caramel Macchiato", 65), ("Orange Americano", 55),
        ("Hazelnut Latte", 55), ("Coco Ice-Cream Latte", 60), ("Bạc sỉu", 50), ("Cà phê muối", 50),
        ("Espresso đen đá", 40), ("Nâu đá", 45), ("Cà phê kem béo", 55),
    )),
    ("Trà", (
        ("Trà quýt", 60), ("Trà thanh yên", 55), ("Trà lựu", 55),
        ("Nhài kem sữa", 55), ("Milo kem sữa", 55), ("Trà vải", 55),
    )),
    ("Matcha", (
        ("Matcha Latte", 60), ("Matcha Caramel", 65), ("Matcha Latte Dâu", 65),
        ("Coco Matcha", 60),
    )),
    ("Soda", (
        ("Soda thanh yên", 55), ("Soda vải", 50), ("Soda đào", 50),
    )),
    ("Smoothie", (
        ("Smoothie xoài", 65), ("Smoothie bơ", 65), ("Smoothie dâu", 65),
    )),
    ("Bánh Croffle", (
        ("Original Croffle", 55), ("Salted Cheese Croffle", 60),
        ("Coconut Croffle", 65), ("Banana Croffle", 65),
    )),
)

MENU = "; ".join(f"{name} {price}k" for _, items in MENU_GROUPS for name, price in items) + "."
