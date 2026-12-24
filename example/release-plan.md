# Release plan

How a change gets from a branch to production.

```mermaid
flowchart LR
  subgraph dev["Development"]
    A["Open pull request"] --> B{"Checks pass?"}
    B -- "no" --> A
  end
  subgraph ship["Release"]
    C["Merge to main"] --> D["Deploy to staging"]
    D --> E{"Smoke test"}
    E -- "ok" --> F(["Production"])
    E -. "fails" .-> G["Roll back"]
  end
  B -- "yes" --> C
```

| Stage | Owner | Gate |
| --- | --- | --- |
| Review | author | two approvals |
| Staging | release lead | smoke test |
| Production | release lead | error rate under 1% |

```mermaid
sequenceDiagram
  participant Dev
  participant CI
  participant Prod
  Dev->>CI: push
  CI-->>Dev: checks green
  Dev->>CI: merge
  CI->>Prod: deploy
  Prod-->>CI: healthy
```
