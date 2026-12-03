#include <stdlib.h>
#include <string.h>

#define MAX_ITEMS 20
#define ITEM_NAME_LEN 32

typedef struct {
    char name[ITEM_NAME_LEN];
    int quantity;
} Item;

typedef struct {
    Item items[MAX_ITEMS];
    int count;
} ShoppingList;

void init_shopping_list(ShoppingList* list) {
    if (list != NULL) {
        list->count = 0;
    }
}

int add_item(ShoppingList* list, const char* name, int quantity) {
    // TODO: Validate pointers, name length (< ITEM_NAME_LEN), quantity (> 0), and capacity (< MAX_ITEMS).
    // Copy name with strcpy, store quantity, increment count, and return 1 (or 0 on failure).
    return 0;
}

int total_quantity(const ShoppingList* list) {
    // TODO: Return 0 if list is NULL or empty; otherwise return sum of quantities.
    return 0;
}

int find_quantity(const ShoppingList* list, const char* name) {
    // TODO: Search active items using strcmp; return quantity or -1 if NULL/not found.
    return -1;
}
