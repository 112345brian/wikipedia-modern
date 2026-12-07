// Seams other features plug into the small features through.

/**
 * Builds the structured reference card for a list item (legacy buildRefCard(li, li)).
 * The returned node is opaque to app code. Return null when the item is not a CS1 citation.
 */
export type RefCardBuilder<Item, Card> = (item: Item) => Card | null;
