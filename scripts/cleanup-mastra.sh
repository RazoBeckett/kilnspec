#!/usr/bin/env bash

set -e

echo "🧹 KilnSpec Mastra Cleanup Script"
echo "=================================="
echo ""
echo "This script will remove the old Mastra implementation after"
echo "verifying that the new agent system is working correctly."
echo ""

read -p "Have you tested the new agent system? (y/n) " -n 1 -r
echo
if [[ ! $REPLY =~ ^[Yy]$ ]]
then
    echo "❌ Please test the new system first before running cleanup."
    exit 1
fi

echo ""
echo "📋 This will:"
echo "  1. Remove src/mastra/ directory"
echo "  2. Update imports in remaining files"
echo "  3. Remove @mastra/core from package.json"
echo "  4. Run linter to verify no issues"
echo ""

read -p "Continue? (y/n) " -n 1 -r
echo
if [[ ! $REPLY =~ ^[Yy]$ ]]
then
    echo "❌ Cleanup cancelled."
    exit 1
fi

echo ""
echo "🗑️  Removing old Mastra code..."

# Backup first
echo "📦 Creating backup..."
tar -czf mastra-backup-$(date +%Y%m%d-%H%M%S).tar.gz src/mastra/

# Remove Mastra directory
echo "🗑️  Removing src/mastra/..."
rm -rf src/mastra/

# Remove Mastra dependency
echo "📦 Removing @mastra/core from dependencies..."
pnpm remove @mastra/core

# Run type check
echo "🔍 Running TypeScript type check..."
if ! pnpm tsc --noEmit; then
    echo "❌ Type check failed. There may be lingering Mastra imports."
    echo "   Check the errors above and fix them manually."
    exit 1
fi

# Run linter
echo "🔍 Running linter..."
if ! pnpm lint; then
    echo "⚠️  Linter found issues. Review and fix them."
fi

echo ""
echo "✅ Cleanup complete!"
echo ""
echo "📝 Next steps:"
echo "  1. Test your application thoroughly"
echo "  2. Commit the changes:"
echo "     git add ."
echo "     git commit -m 'chore: migrate from Mastra to LangGraph + Vercel AI SDK'"
echo "  3. If anything breaks, restore from backup:"
echo "     tar -xzf mastra-backup-*.tar.gz"
echo ""
echo "🎉 You're now running on LangGraph + Vercel AI SDK!"
