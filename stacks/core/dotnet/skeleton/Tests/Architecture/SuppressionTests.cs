using System.Text.RegularExpressions;
using Xunit;

namespace {{PROJECT_NAMESPACE}}.Tests.Architecture;

// An analyzer or nullable warning is switched off only in the protected .editorconfig or project
// file: never by a pragma, an attribute or a generated-code marker in the code, nor by a new build
// settings file.
public sealed partial class SuppressionTests
{
    // Pragmas (C# allows spaces after '#'), a SuppressMessage attribute in any form, and the header
    // that makes Roslyn treat a file as generated and skip its analyzers.
    [GeneratedRegex(@"^\s*#\s*(pragma\s+warning\s+disable|nullable\s+disable)|(\b|Unconditional)SuppressMessage(Attribute)?\s*\(|(?i:<auto-?generated)")]
    private static partial Regex Suppression();

    // File names Roslyn treats as generated code, whose analyzers it skips.
    [GeneratedRegex(@"\.(designer|generated|g|g\.i)\.cs$|(^|/)TemporaryGeneratedFile_", RegexOptions.IgnoreCase)]
    private static partial Regex GeneratedName();

    // Read from the project folder and every folder above it, so a new one anywhere up to the
    // repository root would change the whole build.
    private static readonly string[] BuildSettings =
        ["Directory.Build.props", "Directory.Build.targets", "Directory.Build.rsp", "MSBuild.rsp", ".globalconfig"];

    [Fact]
    public void CodeShouldNotSwitchWarningsOff()
    {
        var root = ProjectRoot();
        var found = Sources(root)
            .SelectMany(path => File.ReadLines(Path.Combine(root, path))
                .Select((line, index) => (line, place: $"{path}:{index + 1}")))
            .Where(entry => Suppression().IsMatch(entry.line))
            .Select(entry => entry.place)
            .ToList();
        Assert.Empty(found);
    }

    [Fact]
    public void SourceShouldNotPoseAsGenerated() =>
        Assert.Empty(Sources(ProjectRoot()).Where(path => GeneratedName().IsMatch(path)).ToList());

    [Fact]
    public void BuildSettingsStayInTheProjectFile() =>
        Assert.Empty(ProjectAndAbove()
            .SelectMany(directory => BuildSettings.Select(name => Path.Combine(directory.FullName, name)))
            .Where(File.Exists)
            .ToList());

    // Every source file but build output, the code tools regenerate (NSwag's DTOs, Reqnroll's
    // code-behind) and this file, whose patterns name what they look for.
    private static IEnumerable<string> Sources(string root) =>
        Directory.EnumerateFiles(root, "*.cs", SearchOption.AllDirectories)
            .Select(path => Path.GetRelativePath(root, path).Replace('\\', '/'))
            .Where(path => !path.StartsWith("bin/", StringComparison.Ordinal)
                && !path.StartsWith("obj/", StringComparison.Ordinal)
                && !path.StartsWith("Generated/", StringComparison.Ordinal)
                && !path.EndsWith(".feature.cs", StringComparison.Ordinal)
                && path != "Tests/Architecture/SuppressionTests.cs");

    // The project folder and the folders above it, up to the repository root: the one holding the
    // specs/ this project links its features from.
    private static IEnumerable<DirectoryInfo> ProjectAndAbove()
    {
        for (var directory = new DirectoryInfo(ProjectRoot()); directory is not null; directory = directory.Parent)
        {
            yield return directory;
            if (Directory.Exists(Path.Combine(directory.FullName, "specs")))
            {
                yield break;
            }
        }
    }

    private static string ProjectRoot()
    {
        var directory = new DirectoryInfo(AppContext.BaseDirectory);
        while (directory is not null && directory.GetFiles("*.csproj").Length == 0)
        {
            directory = directory.Parent;
        }
        return directory?.FullName ?? throw new InvalidOperationException("No project file above the test output.");
    }
}
