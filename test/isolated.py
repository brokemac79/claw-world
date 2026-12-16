"""Pass only explicit fixture settings plus the Windows runtime requirement."""

import os


def node_env(**settings):
    if "SystemRoot" in os.environ:
        settings["SystemRoot"] = os.environ["SystemRoot"]
    return settings
