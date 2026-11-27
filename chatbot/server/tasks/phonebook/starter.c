#include <stdio.h>
#include <stdlib.h>
#include <string.h>

typedef struct {
    char name[32];
    char phone[16];
} Contact;

/**
 * Adds a new contact to a dynamically allocated Contact array.
 * If *count == *capacity, doubles the capacity using realloc().
 * 
 * @param book Pointer to current dynamically allocated Contact array
 * @param count Pointer to number of currently stored contacts
 * @param capacity Pointer to allocated buffer capacity
 * @param name Null-terminated string with contact's name
 * @param phone Null-terminated string with phone number
 * @return Pointer to the (potentially reallocated) Contact array, or NULL on allocation failure
 */
Contact* add_contact(Contact* book, int* count, int* capacity, const char* name, const char* phone) {
    // TODO: 1. If full (*count == *capacity), double the capacity using realloc()
    // TODO: 2. Safely check if reallocation succeeded
    // TODO: 3. Copy name and phone into book[*count]
    // TODO: 4. Increment *count
    // TODO: 5. Return updated pointer

    return book;
}
