#include <stdlib.h>
#include <string.h>

#define MAX_STUDENTS 20
#define NAME_LEN 32

typedef struct {
    char name[NAME_LEN];
    int score;
} StudentRecord;

typedef struct {
    StudentRecord records[MAX_STUDENTS];
    int count;
} Gradebook;

void init_gradebook(Gradebook* gb) {
    if (gb != NULL) {
        gb->count = 0;
    }
}

int add_score(Gradebook* gb, const char* name, int score) {
    // TODO: Validate pointers, name length (< NAME_LEN), score (0..100), and capacity (< MAX_STUDENTS).
    // Copy name with strcpy, store score, increment count, and return 1 (or 0 on failure).
    return 0;
}

double get_average(const Gradebook* gb) {
    // TODO: Return 0.0 if gb is NULL or empty; otherwise return average as double.
    return 0.0;
}

int count_passing(const Gradebook* gb, int passing_score) {
    // TODO: Return number of stored students with score >= passing_score (0 if NULL or empty).
    return 0;
}
