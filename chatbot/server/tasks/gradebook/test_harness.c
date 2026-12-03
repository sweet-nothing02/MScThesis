#include <stdio.h>
#include <stdlib.h>
#include <string.h>
#include <math.h>

// --- Student implementation insertion point ---
{{STUDENT_CODE}}
// --- Student implementation end ---

int main() {
    Gradebook gb;
    init_gradebook(&gb);

    // Test 1: add_score validation, boundary, and capacity
    int t1 = 1;
    if (add_score(NULL, "Alice", 90) != 0) t1 = 0;
    if (add_score(&gb, NULL, 90) != 0) t1 = 0;
    if (add_score(&gb, "TooLongNameWith32CharactersExact", 90) != 0) t1 = 0; // 32 chars -> no room for '\0'
    if (add_score(&gb, "Alice", -1) != 0) t1 = 0;
    if (add_score(&gb, "Alice", 101) != 0) t1 = 0;
    if (add_score(&gb, "MaxLenNameWith31CharactersExact", 0) != 1) t1 = 0; // 31 chars + score 0 should pass
    if (add_score(&gb, "Bob", 100) != 1) t1 = 0;
    if (gb.count != 2 || strcmp(gb.records[1].name, "Bob") != 0 || gb.records[1].score != 100) t1 = 0;

    // Fill remaining 18 slots to reach MAX_STUDENTS (20)
    for (int i = 2; i < MAX_STUDENTS; i++) {
        if (add_score(&gb, "Student", 50) != 1) t1 = 0;
    }
    if (add_score(&gb, "Overflow", 80) != 0 || gb.count != MAX_STUDENTS) t1 = 0;

    if (t1) {
        printf("TEST_1:PASS\n");
    } else {
        printf("TEST_1:FAIL (Check NULL guards, strlen < 32, score 0..100, and MAX_STUDENTS=20)\n");
    }

    // Test 2: get_average empty guard and floating-point division
    Gradebook gb2;
    init_gradebook(&gb2);
    int t2 = 1;
    if (fabs(get_average(NULL) - 0.0) > 1e-9) t2 = 0;
    if (fabs(get_average(&gb2) - 0.0) > 1e-9) t2 = 0;
    add_score(&gb2, "Alice", 85);
    add_score(&gb2, "Bob", 90);
    if (fabs(get_average(&gb2) - 87.5) > 1e-6) t2 = 0;

    if (t2) {
        printf("TEST_2:PASS\n");
    } else {
        printf("TEST_2:FAIL (Expected 0.0 for NULL/empty and 87.5 for [85, 90])\n");
    }

    // Test 3: count_passing inclusive boundary and active count only
    Gradebook gb3;
    init_gradebook(&gb3);
    // Pre-poison unused slot to ensure only [0, count) is scanned
    gb3.records[2].score = 100;
    int t3 = 1;
    if (count_passing(NULL, 50) != 0) t3 = 0;
    if (count_passing(&gb3, 50) != 0) t3 = 0;
    add_score(&gb3, "A", 49);
    add_score(&gb3, "B", 50);
    if (count_passing(&gb3, 50) != 1) t3 = 0;

    if (t3) {
        printf("TEST_3:PASS\n");
    } else {
        printf("TEST_3:FAIL (Check NULL/empty guard, >= passing_score, and looping up to count)\n");
    }

    return 0;
}
