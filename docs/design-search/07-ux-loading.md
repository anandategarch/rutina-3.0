## UI Pro Max Search Results
**Domain:** ux | **Query:** loading skeleton error feedback retry
**Source:** ux-guidelines.csv | **Found:** 6 results

### Result 1
- **Category:** Feedback
- **Issue:** Loading Indicators
- **Platform:** All
- **Description:** Loading feedback should match the expected wait and avoid flashing for near-instant work
- **Do:** Follow platform and component guidance; preserve layout focus and accessible busy status
- **Don't:** Apply one timing threshold to every operation or leave long waits unexplained
- **Code Example Good:** Stable skeleton or progress with aria-busy
- **Code Example Bad:** Flickering spinner or frozen UI
- **Severity:** High

### Result 2
- **Category:** Feedback
- **Issue:** Error Recovery
- **Platform:** All
- **Description:** Help users recover from errors
- **Do:** Provide clear next steps
- **Don't:** Error without recovery path
- **Code Example Good:** Try again button + help link
- **Code Example Bad:** Error message only
- **Severity:** Medium

### Result 3
- **Category:** Animation
- **Issue:** Loading States
- **Platform:** All
- **Description:** Show feedback during async operations
- **Do:** Use skeleton screens or spinners
- **Don't:** Leave UI frozen with no feedback
- **Code Example Good:** animate-pulse skeleton
- **Code Example Bad:** Blank screen while loading
- **Severity:** High

### Result 4
- **Category:** Interaction
- **Issue:** Error Feedback
- **Platform:** All
- **Description:** Users need to know when something fails
- **Do:** Show clear error messages near problem
- **Don't:** Silent failures with no feedback
- **Code Example Good:** Red border + error message
- **Code Example Bad:** No indication of error
- **Severity:** High

### Result 5
- **Category:** Accessibility
- **Issue:** Error Messages
- **Platform:** All
- **Description:** Error messages must be announced
- **Do:** Use aria-live or role=alert for errors
- **Don't:** Visual-only error indication
- **Code Example Good:** role='alert'
- **Code Example Bad:** Red border only
- **Severity:** High

### Result 6
- **Category:** Forms
- **Issue:** Error Placement
- **Platform:** All
- **Description:** Each invalid field needs an inline error connected to that field
- **Do:** Show a specific error below the input and reference it with aria-describedby
- **Don't:** Show only a top-level error without identifying each invalid field
- **Code Example Good:** <input aria-describedby="email-error"><p id="email-error">Enter an email address</p>
- **Code Example Bad:** Red border or summary only
- **Severity:** High

