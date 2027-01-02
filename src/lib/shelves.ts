/* How the library is ordered: every note stands on one shelf, and a series is a set read in order. */
export const SHELVES = [
  { id: "production", name: "Kubernetes and cloud in production", text: "Things that broke, cost too much or said the wrong thing.", color: "yellow" },
  { id: "platform", name: "Platform engineering", text: "Developers ask for what they need, the platform prepares it, and people only review.", color: "blue" },
  { id: "delivery", name: "Delivery and GitOps", text: "Getting a change from a commit to a cluster, and what blocks it on the way.", color: "red" },
  { id: "security", name: "Security and access", text: "Who built it, who may run it, and who holds the password.", color: "green" },
  { id: "mlops", name: "MLOps", text: "Keeping a model, its features and its serving layer in step.", color: "ink" },
] as const;

export const SERIES = [
  { id: "platform-engineering", name: "Platform engineering", deck: "A Service, Its Docs and a Database Without a Ticket", text: "How a developer gets a service, its docs, a release and a database without raising a ticket. Based on the platform I built in atkaridarshan-org." },
  { id: "migrations", name: "Migrations with Argo CD", deck: "Running Them Once per Deploy, Without Blocking the Rest", text: "" },
  { id: "model-to-serving", name: "From model to serving", deck: "Getting the Right Model Version into Production", text: "" },
] as const;

/* Notes shown as a card with their picture on the notes page, and how far down the picture its crop sits, in percent. */
export const COVERS: Record<string, number> = {
  "kubernetes-said-oomkilled-it-wasnt": 27.5,
  "one-value-four-billed-observations": 40,
  "when-multi-az-node-groups-meet-statefulsets": 30.5,
};
