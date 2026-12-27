# Backend services

Server-only domain services belong here: documents, extraction, vault,
evidence, deadlines, drafts, reminders, and audit. Keep route handlers thin by
calling these services instead of placing business rules in the API layer.
