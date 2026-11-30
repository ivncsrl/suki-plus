# Fix inventory deletion and remove GCash

## Changes
- Expand the product-history rule to accept the existing `delete` and `restore` events, while keeping `price` and `restock` history valid.
- Remove GCash from the app’s route and bottom navigation; leave existing GCash records in the database.

## Validation
- Confirm the database accepts the four existing history event types.
- Verify the app builds and the GCash link/page is no longer reachable from the app.
- Check the inventory delete flow against the updated history rule.
