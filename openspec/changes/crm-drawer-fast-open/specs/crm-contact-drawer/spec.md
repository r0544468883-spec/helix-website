## ADDED Requirements

### Requirement: Opening a contact responds at once

Selecting a contact on the CRM home SHALL start opening the drawer within 100ms of the click or tap, before any server reply. The header SHALL already show what the selected row held: the name, the status chip, the role and the company. The drawer body SHALL show a loading state until the contact's contents arrive. The loading state SHALL be announced to assistive technology as busy.

#### Scenario: Clicking a row in the list

- **WHEN** Eran clicks a contact row on the CRM home at 1440x900
- **THEN** within 100ms the drawer is sliding in with that contact's name, status chip, role and company in its header, and the body shows the loading state

#### Scenario: Tapping a row on a phone

- **WHEN** Eran taps a contact row on a 390px-wide viewport
- **THEN** within 100ms the drawer is sliding in from the right edge with the name and status chip in its header, and nothing on the screen requires horizontal scrolling

#### Scenario: Opening a person from the deal board

- **WHEN** Eran selects the contact name on a deal card on the CRM home
- **THEN** within 100ms the drawer is sliding in with that contact's name in its header

#### Scenario: A mixed-direction name while loading

- **WHEN** Eran opens a contact named `רונית בן-דוד` whose role is `Head of Growth`
- **THEN** during the loading state the Hebrew name reads right-to-left and `Head of Growth` reads left-to-right, exactly as after the contents arrive

#### Scenario: Reduced motion while loading

- **WHEN** Eran opens a contact with the operating system set to reduce motion
- **THEN** the drawer appears in its open position at once, with the header filled and the loading state in the body, and the loading state does not pulse

### Requirement: Opening, switching and closing a contact do not reload the home screen

On the CRM home, opening a contact, switching to another contact and closing the drawer SHALL NOT request the home screen from the server. They SHALL request only the one contact's contents. The list, its filter and scroll position, the figures line and the deal board SHALL stay as they were. On crm.helix.co.il, the contents SHALL arrive within 1 second of the click in at least 4 of 5 consecutive opens.

#### Scenario: Opening sends one request

- **WHEN** Eran opens a contact on the CRM home with the browser's network panel recording
- **THEN** exactly one request for that contact's contents is sent, and no request for the CRM home page is sent

#### Scenario: Closing sends no request

- **WHEN** Eran closes an open drawer with the close control
- **THEN** no request to the server is sent, and the URL no longer names a contact

#### Scenario: Switching contacts keeps the list

- **WHEN** Eran has filtered the list, scrolled to the 40th row, opened one contact, closed it and opened another
- **THEN** the filter text and the scroll position are the same as before the first open, and the second contact's drawer shows the second contact

#### Scenario: Contents arrive within a second

- **WHEN** Eran opens 5 different contacts in a row on crm.helix.co.il
- **THEN** in at least 4 of the 5 the loading state is replaced by the full contents within 1 second of the click

### Requirement: The drawer's contents fail visibly and can be retried

A request for a contact's contents that fails, or that gets no reply within 10 seconds, SHALL leave the drawer open with the header from the row and a Hebrew message in the body with a retry control. An expired session SHALL say that the user must sign in again. A contact that no longer exists in the active workspace SHALL close the drawer and show the existing Hebrew "contact not found" notice above the list.

#### Scenario: The network drops

- **WHEN** Eran opens a contact while the browser is offline
- **THEN** the drawer stays open with the contact's name in the header, and the body shows a Hebrew message that the contact could not be loaded and a retry control at least 44px tall

#### Scenario: No reply

- **WHEN** Eran opens a contact and the server does not reply
- **THEN** within 10 seconds the loading state is replaced by the Hebrew message and the retry control

#### Scenario: Retrying after a failure

- **WHEN** Eran presses retry after a failed load and the server is reachable again
- **THEN** the message is replaced by the loading state and then by the contact's full contents

#### Scenario: The session expired

- **WHEN** Eran opens a contact after his session has expired
- **THEN** the drawer body shows a Hebrew message that he must sign in again, and no contact data is shown beyond what the row already held

#### Scenario: The contact was deleted meanwhile

- **WHEN** Eran opens a contact from a list that another user loaded before deleting that contact
- **THEN** the drawer closes, the URL no longer names a contact, and the Hebrew "contact not found" notice is shown above the list

#### Scenario: Supabase is down

- **WHEN** Eran opens a contact while the database is unreachable
- **THEN** the drawer body shows the Hebrew load-failure message and the retry control, and the list behind the drawer is unchanged

### Requirement: A late reply never shows the wrong contact

The drawer SHALL show only contents that belong to the contact currently named in the URL. A reply for a contact that is no longer selected SHALL be discarded.

#### Scenario: Switching before the first reply arrives

- **WHEN** Eran opens contact A and, before A's contents arrive, opens contact B
- **THEN** the drawer shows only B's name and B's contents, and A's contents never appear, even if A's reply arrives after B's

#### Scenario: Closing before the reply arrives

- **WHEN** Eran opens a contact and closes the drawer before its contents arrive
- **THEN** the drawer stays closed when the reply arrives, and the URL does not name a contact

### Requirement: The drawer shows its own edits without being reopened

After an edit made in the drawer succeeds, the drawer SHALL show the updated contents within 2 seconds without being closed and reopened. This applies to a logged call, meeting or note, a WhatsApp touch, a sent email, a status change, edited details, a new or moved deal, and a set or completed next step. If reading the updated contents fails, the drawer SHALL keep showing the contents it had and say in Hebrew that the view may be out of date.

#### Scenario: A logged call appears in the timeline

- **WHEN** Eran saves a call with the text `דיברנו, שולחת הצעה עד חמישי` in the drawer
- **THEN** within 2 seconds the newest timeline entry is that call, without the drawer closing or showing the loading state over its contents

#### Scenario: Edited details

- **WHEN** Eran edits a contact's phone to `054-123-4567` in the drawer and saves
- **THEN** within 2 seconds the details show `054-123-4567` reading left to right, and the contact's home row shows the same number

#### Scenario: Refreshing after an edit fails

- **WHEN** Eran logs a note and the note is saved, but reading the updated contents fails
- **THEN** the drawer keeps its previous contents and shows a Hebrew line that the view may be out of date, with a retry control

## MODIFIED Requirements

### Requirement: The open contact is addressable in the URL

The identity of the open contact SHALL be carried in the CRM home URL as a query parameter, so that the browser's back button closes the drawer and the address can be copied and reopened. A URL that names a contact when the page loads SHALL open that contact's drawer within 1 second after the list renders.

#### Scenario: Back closes the drawer

- **WHEN** Eran opens a contact and then presses the browser back button
- **THEN** the drawer closes, the contact list is shown with its filter and scroll intact, and the URL no longer names a contact

#### Scenario: Forward reopens the drawer

- **WHEN** Eran opens a contact, presses back, and then presses forward
- **THEN** the same contact's drawer opens again and the URL names that contact

#### Scenario: A copied address reopens the same contact

- **WHEN** Eran copies the URL while a contact is open and loads it in a new tab
- **THEN** that tab renders the contact list, and within 1 second after the list renders the same contact's drawer is open with its contents

#### Scenario: Opening from another CRM screen

- **WHEN** Eran selects a contact from the tasks screen or the command palette
- **THEN** the CRM home opens with its list, and within 1 second after the list renders that contact's drawer is open and the URL names the contact

#### Scenario: A URL naming a contact in another workspace

- **WHEN** a URL names a contact id that does not belong to the active workspace
- **THEN** the drawer does not open, no contact data from the other workspace is rendered, and the contact list is shown with a Hebrew notice that the contact was not found

#### Scenario: A malformed contact id

- **WHEN** the URL carries a contact id that is not a valid identifier
- **THEN** the page renders the contact list with no drawer and no server error, returning HTTP 200
