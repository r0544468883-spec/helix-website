## ADDED Requirements

### Requirement: The server answers for a contact's contents within 400 ms

On crm.helix.co.il, a signed-in request for one contact's drawer contents SHALL be answered within 400 ms of server time in at least 9 of 10 consecutive requests, as reported by the response's `Server-Timing` header. A request whose access token has expired SHALL still be answered, and it alone MAY take up to 800 ms.

#### Scenario: Ten warm requests

- **WHEN** a signed-in admin opens 10 different contacts of their workspace one after another on crm.helix.co.il, with the network panel open
- **THEN** in at least 9 of the 10 the contents response's `Server-Timing` durations add up to under 400 ms, and each response is 200 with the contact's name, deals, timeline and open tasks

#### Scenario: An expired access token

- **WHEN** the user opens a contact more than an hour after the page loaded, after the access token has expired but while the session is still valid
- **THEN** the response is 200 with the contact's contents within 800 ms of server time, and the next open is back under 400 ms

#### Scenario: A contact with a long history

- **WHEN** the user opens a contact with 300 timeline entries, 20 deals and 60 open tasks
- **THEN** the response arrives within 400 ms of server time, and the drawer shows the 50 newest timeline entries, all 20 deals and the first 50 open tasks in due-date order

#### Scenario: The database is unreachable

- **WHEN** the database does not answer while a contact is opened
- **THEN** the response is 500, and within 10 seconds of the click the drawer shows the Hebrew load-failed message with its retry control, never an empty drawer

### Requirement: The contents come from the workspace the user is working in

The drawer SHALL read a contact from the workspace the user has switched to, when the user still has a role there. Otherwise it SHALL read from the user's oldest membership. A contact that is not in that workspace SHALL be answered as not found, even when it exists in another workspace the user can reach. Opening a contact SHALL NOT create a workspace, join one or accept an invitation.

#### Scenario: An agency admin inside a client workspace

- **WHEN** an agency admin who has switched to the client workspace "מאפיית לוי" opens a contact from that client's list
- **THEN** the drawer shows that contact's contents

#### Scenario: A contact from the agency's own workspace while switched to a client

- **WHEN** the same agency admin, still switched to "מאפיית לוי", opens a copied address that names a contact of the agency's own workspace
- **THEN** the response is 404, the drawer closes, and the Hebrew "contact not found" notice appears above the list

#### Scenario: A switch to a workspace the user has since been removed from

- **WHEN** a user whose switch points to a workspace they were removed from opens a contact of their oldest workspace
- **THEN** the drawer shows that contact's contents

#### Scenario: A signed-in user with no workspace

- **WHEN** a signed-in user who belongs to no workspace requests a contact's contents
- **THEN** the response is 404, and the user's list of workspaces is the same before and after the request

#### Scenario: A signed-out request

- **WHEN** a request for a contact's contents arrives with no session cookie
- **THEN** the response is 401 with no contact data in its body

#### Scenario: A malformed contact id

- **WHEN** the address names the contact `abc`
- **THEN** the response is 400, and its `Server-Timing` header has no `db` entry
