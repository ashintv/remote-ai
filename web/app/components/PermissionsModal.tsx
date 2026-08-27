"use client";

import { useState } from "react";
import { Lock, X, FolderTree, Terminal, Wrench, Check, ShieldAlert, Cpu, Bot } from "lucide-react";
import type { AgentCapabilities, AgentName, Permission } from "../lib/types";

interface PermissionsModalProps {
  isOpen: boolean;
  onClose: () => void;
  agentName: AgentName;
  capabilities: AgentCapabilities;
  onUpdatePermissions: (agent: AgentName, newPerms: Permission) => void;
}

export function PermissionsModal({
  isOpen,
  onClose,
  agentName,
  capabilities,
  onUpdatePermissions,
}: PermissionsModalProps) {
  if (!isOpen) return null;

  const perms = capabilities.permissions;

  const handleToggle = (key: keyof Pick<Permission, "read_files" | "write_files" | "run_commands" | "use_mcps">) => {
    const updated: Permission = {
      ...perms,
      [key]: !perms[key],
    };
    onUpdatePermissions(agentName, updated);
  };

  const handleToggleAllowedSkill = (skillName: string) => {
    let updatedSkills = [...perms.allowed_skills];
    if (skillName === "*") {
      updatedSkills = updatedSkills.includes("*") ? [] : ["*"];
    } else {
      if (updatedSkills.includes("*")) {
        updatedSkills = capabilities.skills.map((s) => s.name).filter((n) => n !== skillName);
      } else if (updatedSkills.includes(skillName)) {
        updatedSkills = updatedSkills.filter((s) => s !== skillName);
      } else {
        updatedSkills.push(skillName);
        if (updatedSkills.length === capabilities.skills.length) {
          updatedSkills = ["*"];
        }
      }
    }
    onUpdatePermissions(agentName, { ...perms, allowed_skills: updatedSkills });
  };

  const handleToggleAllowedMode = (modeId: string) => {
    let updatedModes = [...perms.allowed_modes];
    if (modeId === "*") {
      updatedModes = updatedModes.includes("*") ? [] : ["*"];
    } else {
      if (updatedModes.includes("*")) {
        updatedModes = capabilities.modes.map((m) => m.id).filter((id) => id !== modeId);
      } else if (updatedModes.includes(modeId)) {
        updatedModes = updatedModes.filter((id) => id !== modeId);
      } else {
        updatedModes.push(modeId);
        if (updatedModes.length === capabilities.modes.length) {
          updatedModes = ["*"];
        }
      }
    }
    onUpdatePermissions(agentName, { ...perms, allowed_modes: updatedModes });
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm animate-in fade-in duration-100 font-mono">
      <div className="relative w-full max-w-lg rounded-xl border border-[#262a36] bg-[#12141a] p-5 shadow-2xl space-y-5 max-h-[90vh] overflow-y-auto">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-[#21242d] pb-3">
          <div className="flex items-center gap-2.5">
            <div className="flex h-7 w-7 items-center justify-center rounded bg-[#181a22] border border-[#272b38] text-cyan-400">
              <Lock size={14} />
            </div>
            <div>
              <h2 className="text-sm font-semibold text-zinc-100 flex items-center gap-2">
                <span className="capitalize">{agentName}.agent</span>
                <span className="text-[10px] text-zinc-500 font-normal">v{capabilities.version}</span>
              </h2>
              <p className="text-[11px] text-zinc-500 font-sans">
                Relay sandbox security & execution policy
              </p>
            </div>
          </div>

          <button
            onClick={onClose}
            className="flex h-7 w-7 items-center justify-center rounded text-zinc-500 hover:bg-[#1a1d26] hover:text-zinc-200 transition-colors"
            aria-label="Close"
          >
            <X size={15} />
          </button>
        </div>

        {/* Permission Toggles */}
        <div className="space-y-2.5">
          <h3 className="text-[10.5px] uppercase tracking-wider text-zinc-500 font-semibold">
            Execution Capabilities
          </h3>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            <button
              onClick={() => handleToggle("read_files")}
              className="flex items-center justify-between p-2.5 rounded-lg bg-[#0d0e13] hover:bg-[#151720] border border-[#21242d] text-left transition-colors"
            >
              <div className="flex items-center gap-2 text-xs text-zinc-300">
                <FolderTree size={13} className="text-zinc-500" />
                <span>read_files</span>
              </div>
              <span
                className={`h-4 w-4 rounded flex items-center justify-center text-[10px] ${
                  perms.read_files ? "bg-emerald-500 text-black font-bold" : "bg-[#1c1f28]"
                }`}
              >
                {perms.read_files && <Check size={11} strokeWidth={3} />}
              </span>
            </button>

            <button
              onClick={() => handleToggle("write_files")}
              className="flex items-center justify-between p-2.5 rounded-lg bg-[#0d0e13] hover:bg-[#151720] border border-[#21242d] text-left transition-colors"
            >
              <div className="flex items-center gap-2 text-xs text-zinc-300">
                <FolderTree size={13} className="text-zinc-500" />
                <span>write_files</span>
              </div>
              <span
                className={`h-4 w-4 rounded flex items-center justify-center text-[10px] ${
                  perms.write_files ? "bg-emerald-500 text-black font-bold" : "bg-[#1c1f28]"
                }`}
              >
                {perms.write_files && <Check size={11} strokeWidth={3} />}
              </span>
            </button>

            <button
              onClick={() => handleToggle("run_commands")}
              className="flex items-center justify-between p-2.5 rounded-lg bg-[#0d0e13] hover:bg-[#151720] border border-[#21242d] text-left transition-colors"
            >
              <div className="flex items-center gap-2 text-xs text-zinc-300">
                <Terminal size={13} className="text-zinc-500" />
                <span>run_commands</span>
              </div>
              <span
                className={`h-4 w-4 rounded flex items-center justify-center text-[10px] ${
                  perms.run_commands ? "bg-emerald-500 text-black font-bold" : "bg-[#1c1f28]"
                }`}
              >
                {perms.run_commands && <Check size={11} strokeWidth={3} />}
              </span>
            </button>

            <button
              onClick={() => handleToggle("use_mcps")}
              className="flex items-center justify-between p-2.5 rounded-lg bg-[#0d0e13] hover:bg-[#151720] border border-[#21242d] text-left transition-colors"
            >
              <div className="flex items-center gap-2 text-xs text-zinc-300">
                <Wrench size={13} className="text-zinc-500" />
                <span>use_mcps</span>
              </div>
              <span
                className={`h-4 w-4 rounded flex items-center justify-center text-[10px] ${
                  perms.use_mcps ? "bg-emerald-500 text-black font-bold" : "bg-[#1c1f28]"
                }`}
              >
                {perms.use_mcps && <Check size={11} strokeWidth={3} />}
              </span>
            </button>
          </div>
        </div>

        {/* Allowed Skills */}
        {capabilities.skills && capabilities.skills.length > 0 && (
          <div className="space-y-1.5">
            <div className="flex items-center justify-between text-xs">
              <span className="text-[10.5px] uppercase tracking-wider text-zinc-500 font-semibold">
                Allowed Skills
              </span>
              <button
                onClick={() => handleToggleAllowedSkill("*")}
                className="text-[11px] text-cyan-400 hover:underline"
              >
                {perms.allowed_skills.includes("*") ? "Custom" : "Allow All (*)"}
              </button>
            </div>

            <div className="flex flex-wrap gap-1.5">
              <button
                onClick={() => handleToggleAllowedSkill("*")}
                className={`px-2 py-0.5 rounded text-xs transition-colors border ${
                  perms.allowed_skills.includes("*")
                    ? "bg-cyan-950/70 border-cyan-700 text-cyan-300 font-medium"
                    : "bg-[#0e1015] border-[#21242d] text-zinc-500 hover:text-zinc-300"
                }`}
              >
                * (all)
              </button>
              {capabilities.skills.map((skill) => {
                const isAllowed =
                  perms.allowed_skills.includes("*") || perms.allowed_skills.includes(skill.name);

                return (
                  <button
                    key={skill.name}
                    onClick={() => handleToggleAllowedSkill(skill.name)}
                    className={`px-2 py-0.5 rounded text-xs transition-colors border ${
                      isAllowed
                        ? "bg-[#161822] border-[#2b3040] text-zinc-200"
                        : "bg-[#0e1015] border-[#181a20] text-zinc-600 line-through"
                    }`}
                  >
                    /{skill.name}
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {/* Allowed Modes (for Bob) */}
        {capabilities.modes && capabilities.modes.length > 0 && (
          <div className="space-y-1.5">
            <div className="flex items-center justify-between text-xs">
              <span className="text-[10.5px] uppercase tracking-wider text-zinc-500 font-semibold">
                Allowed Modes
              </span>
              <button
                onClick={() => handleToggleAllowedMode("*")}
                className="text-[11px] text-cyan-400 hover:underline"
              >
                {perms.allowed_modes.includes("*") ? "Custom" : "Allow All (*)"}
              </button>
            </div>

            <div className="flex flex-wrap gap-1.5">
              <button
                onClick={() => handleToggleAllowedMode("*")}
                className={`px-2 py-0.5 rounded text-xs transition-colors border ${
                  perms.allowed_modes.includes("*")
                    ? "bg-cyan-950/70 border-cyan-700 text-cyan-300 font-medium"
                    : "bg-[#0e1015] border-[#21242d] text-zinc-500 hover:text-zinc-300"
                }`}
              >
                * (all)
              </button>
              {capabilities.modes.map((mode) => {
                const isAllowed =
                  perms.allowed_modes.includes("*") || perms.allowed_modes.includes(mode.id);

                return (
                  <button
                    key={mode.id}
                    onClick={() => handleToggleAllowedMode(mode.id)}
                    className={`px-2 py-0.5 rounded text-xs transition-colors border ${
                      isAllowed
                        ? "bg-[#161822] border-[#2b3040] text-zinc-200"
                        : "bg-[#0e1015] border-[#181a20] text-zinc-600 line-through"
                    }`}
                  >
                    {mode.id}
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {/* MCPs */}
        {capabilities.mcps && capabilities.mcps.length > 0 && (
          <div className="space-y-1.5">
            <span className="text-[10.5px] uppercase tracking-wider text-zinc-500 font-semibold">
              MCP Tools ({capabilities.mcps.length})
            </span>
            <div className="space-y-1 max-h-28 overflow-y-auto">
              {capabilities.mcps.map((mcp) => (
                <div
                  key={mcp.name}
                  className="flex items-center justify-between p-2 rounded bg-[#0d0e13] border border-[#21242d] text-xs"
                >
                  <div>
                    <span className="text-zinc-200 font-semibold">{mcp.name}</span>
                    <p className="text-[10.5px] text-zinc-500">{mcp.description}</p>
                  </div>
                  <span
                    className={`text-[10px] px-1.5 py-0.5 rounded ${
                      perms.use_mcps
                        ? "bg-emerald-950/60 text-emerald-400 border border-emerald-800/40"
                        : "bg-zinc-800 text-zinc-500"
                    }`}
                  >
                    {perms.use_mcps ? "active" : "disabled"}
                  </span>
                </div>
              ))}
            </div>
          </div>
        )}

        <div className="flex justify-end pt-2 border-t border-[#21242d]">
          <button
            onClick={onClose}
            className="px-4 py-1.5 rounded bg-zinc-200 hover:bg-white text-black font-semibold text-xs transition-colors"
          >
            Apply Policies
          </button>
        </div>
      </div>
    </div>
  );
}
