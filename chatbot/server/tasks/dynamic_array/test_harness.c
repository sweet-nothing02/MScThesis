#include <stdio.h>
#include <stdlib.h>

// --- Student implementation insertion point ---
{{STUDENT_CODE}}
// --- Student implementation end ---

int main() {
    int cap = 2;
    int size = 0;
    int* arr = (int*)malloc(cap * sizeof(int));
    if (!arr) {
        printf("INIT_FAIL\n");
        return 1;
    }

    // Test 1: Append within initial capacity
    arr = push_back(arr, &size, &cap, 10);
    if (arr && size == 1 && cap == 2 && arr[0] == 10) {
        printf("TEST_1:PASS\n");
    } else {
        printf("TEST_1:FAIL (Expected size=1 cap=2 arr[0]=10)\n");
    }

    // Test 2: Fill to initial capacity
    arr = push_back(arr, &size, &cap, 20);
    if (arr && size == 2 && cap == 2 && arr[1] == 20) {
        printf("TEST_2:PASS\n");
    } else {
        printf("TEST_2:FAIL (Expected size=2 cap=2 arr[1]=20)\n");
    }

    // Test 3: Trigger dynamic reallocation (double to cap=4)
    arr = push_back(arr, &size, &cap, 30);
    if (arr && size == 3 && cap == 4 && arr[0] == 10 && arr[1] == 20 && arr[2] == 30) {
        printf("TEST_3:PASS\n");
    } else {
        printf("TEST_3:FAIL (Expected size=3 cap=4 and [10, 20, 30])\n");
    }

    free(arr);
    return 0;
}
