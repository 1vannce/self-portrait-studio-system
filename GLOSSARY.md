# Self Portrait Studio System

The booking and studio operations app for OH MEDIA Studio, a self-portrait photography studio. Customers book a package and add-ons, staff run the session and record payments, and admins manage packages and add-ons. Source: `docs/STUDIO-BOOKING-SYSTEM-ERD.md` and `src/db/schemas/`.

## People

**Customer**:
A person who books a session, stored by full name, email, and an optional mobile number. The mobile number is unique when present.
_Avoid_: client, guest, user

**Staff**:
A studio team member who checks customers in, runs the session timer, and records payments. Also the name of the table that holds staff and admin accounts.
_Avoid_: employee, cashier

**Admin**:
A staff account with the admin role. Admins also create, update, and deactivate packages and add-ons.
_Avoid_: owner, superuser

## Booking

**Package**:
A type of studio session the customer can book, with its inclusions, price, max pax, included pax, session length, photo selection time, and overtime terms.
_Avoid_: service, session type, product

**Quote-only package**:
A package with no fixed price or duration, priced by quotation (the Custom Package).
_Avoid_: custom booking, open package

**Reservation**:
One customer's booking of a package at a scheduled time. It has a unique reservation code.
_Avoid_: appointment

**Booking link**:
A personal, single-use link that opens the booking portal for one customer or one Messenger contact. It carries a random token whose hash is stored, lasts 24 hours, and is revoked when another link of the same owner makes a booking. Only an unused, unrevoked, unexpired link can create a booking.
_Avoid_: portal link (used alone), invite code

**Messenger contact**:
A Messenger user identified by the page-scoped PSID from Botcake. A contact can book through a Messenger booking link and becomes linked to a customer when the booking is confirmed.
_Avoid_: Messenger user, lead

**Time slot**:
A date with a start and end time that a reservation can take, within opening hours (8:00 AM to 6:00 PM, Asia/Manila). Reservations start on the hour and each holds one hour; none starts during the lunch break or on a blocked date.
_Avoid_: schedule, booking slot

**Pax**:
The number of people in a session. A package sets the max pax. Pets are counted separately.
_Avoid_: headcount, party size

**Included pax**:
The number of people a package price covers, such as 2 for Solo/Duo and 4 for Squad. Kids aged 6 to 12 fill these places first; only people beyond it need an add-on.
_Avoid_: free pax, base pax

**Blocked date**:
A date the studio is closed, such as a holiday or a team event an admin blocks. No new reservation can start on it; reservations made before it was blocked stay until staff reschedule or cancel them.
_Avoid_: closed day, holiday (used alone)

**Occasion**:
The optional reason for the session, such as a birthday.
_Avoid_: event, theme

**Backdrop**:
The background color the customer picks, such as brown, white, black, or gray. For a package with unlimited colors (Squad), it stores the starting color.
_Avoid_: theme, background (used alone)

**Add-on**:
An extra on a reservation, such as an extra person, extra print, raw soft copies, or a USB. Some add-ons allow a quantity; the others are locked to 1.
_Avoid_: extra, upgrade, additional charge

**Extension**:
A longer session made by reserving two or more back-to-back time slots at booking.
_Avoid_: overtime, add time

**Overtime**:
Time a session runs past its package length, billed for each full overtime interval at the overtime rate.
_Avoid_: extension, extra time

**Price snapshot**:
The package price, session length, and overtime terms copied into a reservation, and the unit price copied into each reservation add-on, at booking time. Later price changes do not affect it.
_Avoid_: locked price, historical price

**Soft copy**:
A digital photo file given to the customer.
_Avoid_: digital copy, file

## Session and status

**Reservation status**:
Where a reservation is: confirmed, checked in, in session, completed, cancelled, or no-show.
_Avoid_: booking state, stage

**Check-in**:
Staff marking that the customer has arrived. The status moves from confirmed to checked in.
_Avoid_: arrival, sign-in

**Session timer**:
The start and end times staff record when the session begins and ends. They are used to work out overtime.
_Avoid_: stopwatch, clock

**Grace period**:
The 10 minutes a customer may be late. After that, staff may move them to the next open slot and the reservation stays confirmed.
_Avoid_: buffer, allowance

**Short notice**:
A cancellation or reschedule told to the studio less than 3 working days before the time slot.
_Avoid_: late cancellation

**No-show**:
A confirmed reservation whose customer never arrived. Staff can set it once the grace period has passed, and a daily job sets the rest after closing. It is a final status.
_Avoid_: cancelled (they are different statuses)

## Payments

**Payment**:
Money a staff member records against a reservation after the session, by cash or QRPh, with a reference number when there is one. One reservation can have many payments.
_Avoid_: transaction (used alone), order

**Total**:
The package price, plus each add-on's quantity times its unit price, plus the overtime charge.
_Avoid_: bill, invoice

**Balance**:
The total minus all payments made, leaving out reversed ones.
_Avoid_: amount due, remaining

**Reversal**:
An admin's record, with a reason, that a payment was recorded by mistake. The payment stays on the list but no longer counts. It moves no money.
_Avoid_: refund, void, correction

**Payment status**:
Unpaid, partial, or paid, worked out from the balance and never stored. A completed reservation can still be unpaid.
_Avoid_: billing status

## Records

**Deactivate**:
Hide a package, add-on, or staff account by setting it inactive. Records are never hard deleted, except that unblocking a blocked date removes its row and keeps it in the audit log.
_Avoid_: delete, archive

**Audit log**:
An append-only record of each data change, login, logout, and failed login, with the old and new values. It is saved in the same transaction as the change.
_Avoid_: history, activity log
