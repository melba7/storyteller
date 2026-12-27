#!/usr/bin/env bash
# What keeps the Mac busy when every walk is slow: the programs that take the most of it, by their
# names alone, and the simulators that are on.
#
#   mac-load.sh        (the helper runs it like any other look)
set -u
uptime
ps -Ao pcpu=,pmem=,etime=,comm= | sort -rn | head -n 30 |
  awk '{ name = $4; for (i = 5; i <= NF; i++) name = name " " $i
         parts = split(name, names, "/"); print $1 "%", $2 "%", $3, names[parts] }'
echo "Programs: $(ps -Ao pid= | wc -l | tr -d ' ')"
xcrun simctl list devices booted
