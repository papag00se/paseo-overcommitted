# Agent Instructions

Never declare an upper bound on the Paseo version (requirements.paseo, requirements.app, or @getpaseo/* ranges). Paseo releases too fast to track; declare only the minimum version the plugin needs.

## Public repository
This plugin is public. Never put code, paths, hostnames, project names, tool names or data that are specific to this machine or to the author's private projects in it (for example the Daz board database, `bin/alerts`, local file paths). Machine-specific behavior belongs in a private fork or in the private project that uses the plugin, through the plugin's public settings and APIs. Only generic, configurable features may be added here.
