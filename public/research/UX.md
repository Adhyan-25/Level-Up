# Using the live comparison

Try one query on both sides. Type **prompt**, choose **Backend**, then clear the filters. Both designs should show one result, then none, then three. Turn off **Sync filters** to explore each side independently. For small controls, choose **Expand preview** and then **Actual size**.

## What we checked

The local viewer ran in Chrome 159 on Windows with 320, 390 and 1280 CSS pixel widths. All 16 checks passed using keyboard input, desktop and mobile previews, both motion settings, and controlled asset failures. These checks cover the viewer. They do not regrade the original experiments or establish accessibility conformance. Physical touch devices, screen readers and other browsers remain untested.

| Consideration | Finding and decision |
| --- | --- |
| 1. Rolling numbers | Recorded counts stay still. A live filter changes the count directly, with no invented intermediate values. |
| 2. Brief stagger | Both panels appear without a programmed delay between them. Keeping their controls in sync helps side-by-side reading. |
| 3. Exaggeration | Small hover and focus effects emphasize actions. Metric sizes stay fixed. |
| 4. Shared elements | Expanding opens a separate copy with the same query. Escape returns focus to the original button. |
| 5. Origin-aware popover | The companion hint uses a page dock. The preview uses a full dialog because it needs reading space. |
| 6. Meaningful morph | The size control changes its label from **Actual size** to **Fit width**. The label describes the next action. |
| 7. Bounded snap | Page top and Workshops give repeatable positions. Readers can scroll freely in between. |
| 8. Squash and stretch | Avoid distorting previews. Both widths fit their frames with reduced motion enabled. |
| 9. Rubber banding | The viewer leaves edge behavior to the browser. |
| 10. Progress | The tour displays a step count. The preview shows a waiting message while its frame starts. |
| 11. Doherty threshold | The source count changed in the same input event. In one local run the paired count was observable within **70 ms**, including automation overhead. Paint time was outside the measurement. |
| 12. Anticipation | The desktop hint suggests trying links, search and filters. Smaller widths rely on control labels. |
| 13. Skeleton | A reserved frame and waiting message hold space. With image requests held open, the loader cleared within the test’s 2.1 s limit. |
| 14. Fitts’s law | The tested outer comparison controls were at least 38 CSS pixels tall. Scaled inner controls can be much smaller. Use **Actual size** for precision. |
| 15. Focal emphasis | Selected view controls use a filled state. The current pair has its own verdict above the previews. |
| 16. Change feedback | A mixed-case search with outer spaces returned one matching workshop. Choosing Backend then showed the empty state. |
| 17. Interruption | Rapid size switches settled on the requested view. Escape closed the expanded preview and exited a separate tour test. |
| 18. Peak-end completion | The 12-step tour ends at the Coach download. Finish returned keyboard focus to the tour launcher. |
| 19. Fling | Scrolling uses browser behavior. We did not test touch momentum on hardware. |

## Recovery

With JavaScript disabled or the preview bundle missing, the initial two saved captures were available. When frames never reported ready, **Show screenshots** restored both images. With image requests held open, the live directory showed all three workshops after the loader cleared.
