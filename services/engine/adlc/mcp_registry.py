from __future__ import annotations

from collections.abc import Callable
from dataclasses import dataclass, field
from typing import Any

from mcp.server.mcpserver import MCPServer

from adlc.models import ToolRiskTier, UserRole


class ToolSecurityError(PermissionError):
    """Raised when a tool call violates RBAC or attempts an unapproved TIER_2_WRITE_HITL call."""


@dataclass
class RegisteredMCPTool:
    name: str
    server: str
    description: str
    risk_tier: ToolRiskTier
    allowed_roles: list[UserRole]
    handler: Callable[[dict[str, Any]], dict[str, Any]]
    schema: dict[str, Any] = field(default_factory=dict)


class MCPToolRegistry:
    """Central MCP v2 tool registry enforcing RBAC and hard HITL approval locks."""

    def __init__(self) -> None:
        self._tools: dict[str, RegisteredMCPTool] = {}
        self.mcp_server = MCPServer("agentic-ai-studio-mcp")

    def register(
        self,
        name: str,
        server: str,
        description: str,
        risk_tier: ToolRiskTier,
        allowed_roles: list[UserRole],
        handler: Callable[[dict[str, Any]], dict[str, Any]],
        schema: dict[str, Any] | None = None,
    ) -> None:
        tool = RegisteredMCPTool(
            name=name,
            server=server,
            description=description,
            risk_tier=risk_tier,
            allowed_roles=allowed_roles,
            handler=handler,
            schema=schema or {},
        )
        self._tools[name] = tool

        # Expose read/draft tools on the protocol-compliant MCP v2 server instance
        if risk_tier != ToolRiskTier.TIER_2_WRITE_HITL:
            self.mcp_server.add_tool(
                fn=handler,
                name=name.replace(".", "_"),
                description=f"[{risk_tier.value}] {description}",
            )

    def list_tools(self) -> list[dict[str, Any]]:
        return [
            {
                "name": t.name,
                "server": t.server,
                "description": t.description,
                "risk_tier": t.risk_tier.value,
                "allowed_roles": [r.value for r in t.allowed_roles],
            }
            for t in self._tools.values()
        ]

    def get(self, name: str) -> RegisteredMCPTool:
        if name not in self._tools:
            raise KeyError(f"Unknown MCP tool: {name}")
        return self._tools[name]

    def invoke(
        self,
        name: str,
        args: dict[str, Any],
        role: UserRole,
        hitl_approved: bool = False,
    ) -> dict[str, Any]:
        tool = self.get(name)

        if role not in tool.allowed_roles:
            raise ToolSecurityError(
                f"RBAC denied: role '{role.value}' cannot invoke '{name}'."
            )

        # Hard architectural boundary: TIER_2_WRITE_HITL cannot run without explicit human approval
        if tool.risk_tier == ToolRiskTier.TIER_2_WRITE_HITL and not hitl_approved:
            raise ToolSecurityError(
                f"HITL lock: tool '{name}' ({tool.risk_tier.value}) requires explicit human approval."
            )

        return tool.handler(args)


GLOBAL_MCP_REGISTRY = MCPToolRegistry()
