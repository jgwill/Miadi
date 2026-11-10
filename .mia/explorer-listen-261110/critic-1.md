# miadi-ui-critic, pass 1, 2026-11-10 (shots: shots/*-{1..6}*.png, build ROO1xpx)

U1 breaks: the voice and the voice answer are not connected; Record does not pause the reader, Listen from here does not stop a recording; the browser voice is read into the microphone.
U2 breaks: opening "Go to a part" overflows the phone; the nowrap title span has no zero minimum width (listen.tsx:121-123).
U3 weakens: the part being read is marked gold, the paused colour, the same reading or paused.
U4 weakens: padding-left 12px on the reading mark rewraps the text at every part change.
U5 weakens: on a phone the part's action row changes shape with its state (Pause beside Answer, Listen from here stacked at rest).
U6 weakens: the answer form opening inside the new row is not walked and is squeezed beside the listen button.
U7 weakens: the voice scrolls the page to each new part, pulling away a person who is typing or rereading.
U8 weakens: on a phone the player wraps "reading · part 8 of / 12" and cuts the title to three words.
U9 weakens: "Go to a part" opens as a loose list, no open state, ArrowDownToLine at the left, stays open after a jump.
U10 weakens: the parts list shows AudioLines live green "being read" while paused.
U11 fine-but: three Pause controls for one voice; the top button pairs Headphones with "Resume listening"; its title does not change.
U12 fine-but: the listen bar takes two rows at 1280 and three on a phone.
U13 fine-but: AudioLines is not in the state set; the player frame and its Pause are both gold; the player overhangs the text column by 4 px.
U14 fine-but: aria-live on the player title makes a screen reader speak over the browser voice.
U15 fine-but: the dark ground is on the shell div, not html/body, so a scroll overshoot shows white (predates the change).

VERDICT: 2 breaks, 8 weakens, 5 fine-but
