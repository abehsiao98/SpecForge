using System.Runtime.Serialization;

namespace {{PROJECT_NAMESPACE}}.Tests.Smoke;

public enum RowProbeKind
{
    [EnumMember(Value = "plain-row")]
    Plain,

    [EnumMember(Value = "special-row")]
    Special,
}
