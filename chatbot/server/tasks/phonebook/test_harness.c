#include <stdio.h>
#include <stdlib.h>
#include <string.h>

// --- Student implementation insertion point ---
{{STUDENT_CODE}}
// --- Student implementation end ---

int main() {
    int cap = 2;
    int count = 0;
    Contact* book = (Contact*)malloc(cap * sizeof(Contact));
    if (!book) {
        printf("INIT_FAIL\n");
        return 1;
    }

    // Test 1: Add within initial capacity
    book = add_contact(book, &count, &cap, "Alice", "12345");
    if (book && count == 1 && cap == 2 && strcmp(book[0].name, "Alice") == 0 && strcmp(book[0].phone, "12345") == 0) {
        printf("TEST_1:PASS\n");
    } else {
        printf("TEST_1:FAIL (Expected count=1 cap=2 name='Alice')\n");
    }

    // Test 2: Fill to initial capacity limit
    book = add_contact(book, &count, &cap, "Bob", "67890");
    if (book && count == 2 && cap == 2 && strcmp(book[1].name, "Bob") == 0 && strcmp(book[1].phone, "67890") == 0) {
        printf("TEST_2:PASS\n");
    } else {
        printf("TEST_2:FAIL (Expected count=2 cap=2 name='Bob')\n");
    }

    // Test 3: Add third contact triggering dynamic reallocation (doubling to cap=4)
    book = add_contact(book, &count, &cap, "Charlie", "11223");
    if (book && count == 3 && cap == 4 && 
        strcmp(book[0].name, "Alice") == 0 && 
        strcmp(book[1].name, "Bob") == 0 && 
        strcmp(book[2].name, "Charlie") == 0) {
        printf("TEST_3:PASS\n");
    } else {
        printf("TEST_3:FAIL (Expected count=3 cap=4 and preserved Alice/Bob/Charlie)\n");
    }

    free(book);
    return 0;
}
