#include <stdio.h>
#include <stdlib.h>
#include <string.h>

// --- Student implementation insertion point ---
{{STUDENT_CODE}}
// --- Student implementation end ---

int main() {
    ShoppingList list;
    init_shopping_list(&list);

    // Test 1: add_item validation, boundary, and capacity
    int t1 = 1;
    if (add_item(NULL, "Apples", 3) != 0) t1 = 0;
    if (add_item(&list, NULL, 3) != 0) t1 = 0;
    if (add_item(&list, "TooLongItemWith32CharactersExact", 3) != 0) t1 = 0; // 32 chars -> no room for '\0'
    if (add_item(&list, "Apples", 0) != 0) t1 = 0;
    if (add_item(&list, "Apples", -5) != 0) t1 = 0;
    if (add_item(&list, "MaxItemNameWith31CharactersExac", 1) != 1) t1 = 0; // 31 chars should pass
    if (add_item(&list, "Milk", 2) != 1) t1 = 0;
    if (list.count != 2 || strcmp(list.items[1].name, "Milk") != 0 || list.items[1].quantity != 2) t1 = 0;

    // Fill remaining 18 slots to reach MAX_ITEMS (20)
    for (int i = 2; i < MAX_ITEMS; i++) {
        if (add_item(&list, "Bread", 1) != 1) t1 = 0;
    }
    if (add_item(&list, "Overflow", 1) != 0 || list.count != MAX_ITEMS) t1 = 0;

    if (t1) {
        printf("TEST_1:PASS\n");
    } else {
        printf("TEST_1:FAIL (Check NULL guards, strlen < 32, quantity > 0, and MAX_ITEMS=20)\n");
    }

    // Test 2: total_quantity empty guard and active sum
    ShoppingList list2;
    init_shopping_list(&list2);
    list2.items[2].quantity = 999; // poison unused slot
    int t2 = 1;
    if (total_quantity(NULL) != 0) t2 = 0;
    if (total_quantity(&list2) != 0) t2 = 0;
    add_item(&list2, "Apples", 4);
    add_item(&list2, "Milk", 2);
    if (total_quantity(&list2) != 6) t2 = 0;

    if (t2) {
        printf("TEST_2:PASS\n");
    } else {
        printf("TEST_2:FAIL (Expected 0 for NULL/empty and 6 for [4, 2])\n");
    }

    // Test 3: find_quantity exact match and -1 not-found
    int t3 = 1;
    if (find_quantity(NULL, "Milk") != -1) t3 = 0;
    if (find_quantity(&list2, NULL) != -1) t3 = 0;
    if (find_quantity(&list2, "Apples") != 4) t3 = 0;
    if (find_quantity(&list2, "Milk") != 2) t3 = 0;
    if (find_quantity(&list2, "Coffee") != -1) t3 = 0;

    if (t3) {
        printf("TEST_3:PASS\n");
    } else {
        printf("TEST_3:FAIL (Check NULL guards, strcmp == 0, and returning -1 when not found)\n");
    }

    return 0;
}
