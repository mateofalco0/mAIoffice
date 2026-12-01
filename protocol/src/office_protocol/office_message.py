from pydantic import BaseModel, ConfigDict


class OfficeMessage(BaseModel):
    # Defaults such as the message type are still always sent, so the schema must require them.
    model_config = ConfigDict(
        frozen=True, extra="forbid", json_schema_serialization_defaults_required=True
    )
