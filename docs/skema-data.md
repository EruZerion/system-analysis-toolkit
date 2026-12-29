# Skema Data (JSON Schema)

## Overview
The system-analysis-toolkit stores project data in a single versioned JSON file with the following structure:

```json
{
  "requirements": [
    {
      "id": "REQ-001",
      "type": "functional|non-functional",
      "priority": "must|should|could|wont",
      "status": "draft|approved|in-progress|done|rejected",
      "description": "Detailed requirement description",
      "actor": "Stakeholder name"
    }
  ],
  "use_cases": [
    {
      "id": "UC-001",
      "title": "Use Case Title",
      "description": "Brief description",
      "preconditions": "List of preconditions",
      "main_flow": "Step-by-step main flow",
      "alternate_flows": ["Alternative flow 1", "Alternative flow 2"],
      "linked_requirements": ["REQ-001"]
    }
  ],
  "erd": {
    "entities": [
      {
        "name": "Entity Name",
        "attributes": [
          {
            "name": "Attribute Name",
            "type": "string|int|bool|null",
            "primary_key": true|false,
            "nullable": true|false
          }
        ],
        "relations": [
          {
            "target": "Entity Name",
            "cardinality": "1:1|1:N|N:1|N:M",
            "foreign_key": "attribute_name"
          }
        ]
    ],
    "relationships": [
      {
        "entity1": "Entity Name",
        "entity2": "Entity Name",
        "cardinality": "1:1|1:N|N:1|N:M",
        "description": "Optional description"
      }
    ]
  }
}
```

## Validation Checklist

- [ ] JSON file is valid (run `node -c "require('fs').readFileSync('data.json','utf8')"`)
- [ ] All requirement IDs are unique
- [ ] All use case IDs are unique
- [ ] ERD entities have valid attribute types
- [ ] All relations reference existing entities
- [ ] Priority and status values are from allowed lists
