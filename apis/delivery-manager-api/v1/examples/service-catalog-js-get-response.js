/*
 * CATALOG
 *
 * depends on 'underscore' and catalog_js
 */
// umdjs wrapper see https://github.com/umdjs/umd/blob/master/returnExports.js
(function (root, factory) {
    if (typeof define === 'function' && define.amd) {
        // AMD. Register as anonymous module
        define([
            'underscore', 
            'property_manager/lib/catalog_js',
            'property_manager/lib/utilities',
            'property_manager/lib/validation_messages'
        ], factory);

    } else if (typeof module === 'object' && module.exports) {
        // Node. (or other modules.exports environments
        module.exports = factory(
            require('underscore'), 
            require('../src/main/webapp/ui/property_manager/lib/catalog_js'),
            require('../src/main/webapp/ui/property_manager/lib/utilities'),
            require('../src/main/webapp/ui/property_manager/lib/validation_messages')
        );

    } else {
        // Browser globals (root is window)
        var PropertyManager = root.PropertyManager || {};
        PropertyManager.CatalogJS = factory(root._, root.PropertyManager.CatalogJS);
    }
}(this, function(_, CatalogJS, Utilities, ValidationMessages) {

var PropertyManager = {
    CatalogJS: CatalogJS,
    Utilities: Utilities,
    ValidationMessages: ValidationMessages
};

"use strict";

PropertyManager.CatalogJS.register({
	'global': {
		validate: function(root) {
			var stats = this.getStats();
			this.checkLimit('clientip_per_property', function() {
				return stats.numClientIPMatches;
			});
			this.checkLimit('max_clientip_per_match', function() {
				return stats.maxClientIPMatchesPerMatch;
			});
		}
	},
	'conditions' : {
		'clientip' : {
			'1.0' : {
				
				    // condition specific logic for limit checking.
				    // see https://gsd.akamai.com/jira/browse/PAPI-65
				    analyze: function(match) {
				        if (match.name === "clientip" && match.options.value != null) {
				            this.incrementStat('numClientIPMatches', 1);
				            if (match.options.value.length > this.getStat('maxClientIPMatchesPerMatch')) {
				                this.setStat('maxClientIPMatchesPerMatch', match.options.value.length);
				            }
				        }
				    }
				
			}
		},
        'hostname': {
            '1.1': {
                hasOverlap: {
                    hasoverlap_hostname_hostname: function(cond1, cond2) {
                        if ((cond1.options.matchOperator === "IS_EMPTY" && cond2.options.matchOperator ===  "IS_EMPTY") ||
                            (cond1.options.matchOperator === "IS_NOT_EMPTY" && cond2.options.matchOperator ===  "IS_NOT_EMPTY")
                        ) {
                            return true;
                        } else if (
                            (cond1.options.matchOperator === "IS_NOT_EMPTY" && cond2.options.matchOperator ===  "IS_EMPTY") ||
                            (cond1.options.matchOperator === "IS_EMPTY" && cond2.options.matchOperator ===  "IS_NOT_EMPTY")
                        ){
                            return false;
                        } else if (
                            (cond1.options.matchOperator === "IS_NOT_EMPTY" && cond2.options.matchOperator ===  "IS_ONE_OF") ||
                            (cond1.options.matchOperator === "IS_ONE_OF" && cond2.options.matchOperator ===  "IS_NOT_EMPTY")
                        ) {
                            return true;
                        } else if (
                            (cond1.options.matchOperator === "IS_EMPTY" && cond2.options.matchOperator ===  "IS_ONE_OF") ||
                            (cond1.options.matchOperator === "IS_ONE_OF" && cond2.options.matchOperator ===  "IS_EMPTY")
                        ) {
                            return false;
                        } else if (
                            (cond1.options.matchOperator === "IS_NOT_EMPTY" && cond2.options.matchOperator ===  "IS_NOT_ONE_OF") ||
                            (cond1.options.matchOperator === "IS_NOT_ONE_OF" && cond2.options.matchOperator ===  "IS_NOT_EMPTY")
                        ) {
                            return true;
                        } else if (
                            (cond1.options.matchOperator === "IS_EMPTY" && cond2.options.matchOperator ===  "IS_NOT_ONE_OF") ||
                            (cond1.options.matchOperator === "IS_NOT_ONE_OF" && cond2.options.matchOperator ===  "IS_EMPTY")
                        ) {
                            return true;
                        } else {
                            var compareresult = this.hasoverlap_values(cond1.options.values, cond2.options.values,
                                this._caseMatters(cond1, cond2));
                            return this._evaluateResults(compareresult, cond1, cond2);
                        }
                    }
                }
            }
        }
	},
	'features' : {
		'modoutgoingrespheader' : {
			'1.1' : {
				
						validate: function(feature){
							if(feature.options.standard_add_header_name==="content-type"||feature.options.standard_delete_header_name==="content-type"||feature.options.standard_modify_header_name==="content-type"){
								if(this.property.productName==="Adaptive_Media_Delivery")
									{
										this.messages.add({
											node:feature,
											messageType:'generic_behavior_issue',
											messageId:'modoutgoingrespheader_hddata_conflict',
											severity:'error'
										});
									}
							}
						}
					
			}
		},
		'protocoldowngrade' : {
			'1.0' : {
				
				        validate: function(feature) {
				            if (feature.options.status === "on") {
				                if (this.nodes[0].options.is_secure === true && this.hostnames.length > 1 ) {
				                        this.messages.add({
				                            node: feature,
				                            messageType: 'generic_behavior_issue',
				                            severity: 'error',
				                            messageId:'protocoldowngrade_one_hostname'
				                        });
				                } 
				            }
				        }
				    
			}
		},
		'mfro' : {
			'1.0' : {
				
					upgrade: function(feature, other) {
						other.options.status = feature.options.status;
						other.options.lfo_type = "nonpoc";
						return other;
					}
				
			}
		},
		'randomseek' : {
			'1.1' : {
				
				        validate: function(feature) {
				            if (feature.options.flv === "true" || feature.options.mp4 === "true") {
				                if (this.property.productName === "Download_Delivery") {
				                    var lfoFeature = this._configState.getBehaviorsByNameVersion("largefileoptimizations");
				                    if (lfoFeature === null || lfoFeature.length === 0 || lfoFeature[0].options.status !== "on") {
				
				                        this.messages.add({
				                            node: feature,
				                            neededFeature: {
				                                name: 'largefileoptimizations'
				                            },
				                            messageType: 'need_feature',
				                            severity: "warning",
				                            messagepath: "validation.need_feature.need_lfo"
				                        });
				
				                    }
				                } else {
				                    var mfroFeature = this._configState.getBehaviorsByNameVersion("mfro");
				                    if (mfroFeature === null || mfroFeature.length === 0 || mfroFeature[0].options.status !== "on") {
				
				                        this.messages.add({
				                            node: feature,
				                            neededFeature: {
				                                name: 'mfro'
				                            },
				                            messageType: 'need_feature',
				                            messagepath: "validation.need_feature.need_lfo",
				                            severity: "warning"
				                        });
				
				                    }
				
				                }
				            }
				        }
				    
			}
		},
		'origin' : {
			'1.3' : {
				
					validate: function(feature) {
						var self = this;
				
						var _underrideCertMismatch = function(underrideCerts, attributeName, messageId, feature){
							if (underrideCerts.length > 0){
								var missingTrustCerts = [];
								for (var i=0; i<underrideCerts.length; i++){
									var underrideTrustCert = underrideCerts[i];
									if (feature.options[attributeName] == null || 
										!_.contains(_.pluck(feature.options[attributeName],"sha1Fingerprint"), underrideTrustCert.sha1Fingerprint)
									){
										missingTrustCerts.push(underrideTrustCert);
									}
								}
								if (missingTrustCerts.length > 0){
									self.messages.add({
										node: feature,
										messageType: PropertyManager.ValidationMessages.Types.generic_behavior_issue,
										messageId: messageId,
										severity: "warning",
										attributeName: ["origin_cert", attributeName],
										params: [_.pluck(missingTrustCerts,'subjectCN').join(", ")]
									});
								}
							}
						};
				
						if (feature.options.type === "customer") {
							_.each(this.hostnames, function(hostname, index) {
								var hostnameNode;
								if (feature.options.hostname === hostname) {
									hostnameNode = {
										name: hostname,
										nodeType: "hostname",
										index: index
									};
									this.messages.add({
										node: feature,
										//validation engine will validate that this is a valid message type
										messageType: 'generic_behavior_issue',
										messageId: "origin_name_hostname_overlap",
										severity: "warning",
										params: [hostnameNode]
									});
								}
							}, this);
						}
				
						var AK_FORWARD_HOST_HEADER_GHOST = "%(AK_FORWARD_HOST_HEADER)";
						var AK_FORWARD_HOST_HEADER_PM = "{{Forward Host Header}}";
				
						// check that this is not a netstorage origin, and that it's not set to warn mode
						if (this.root.options.is_secure !== true || feature.options.type === "netstorage" || feature.options.origin_cert_delegate==="warn")
						{
							return;
						}
				
						// check format of match-hostnames
						var matchHostnames = feature.options.origin_cert_valid_cn_other;
						var hasWildcardHostname = _.each(matchHostnames, function(matchHostname){
							if (matchHostname.indexOf("*")>-1){
								this.messages.add({
									node: feature,
									messageType: 'generic_behavior_issue',
									messageId: "origin_valid_cn_wildcard.html",
									severity: "warning",
									params: [matchHostname]
								});
							}
						}, this);
				
						var sslUnderride = this.property.sslUnderride;
						// check that there are actually underride settings
						if (sslUnderride == null){
							return;
						}
				
						// check whether any trust-cert's are missing
						_underrideCertMismatch(sslUnderride.trustCerts, "origin_cert_custom_certs","origin_missing_trust_certs_from_underride.html", feature);
				
						// check whether any trust-ca-cert's are missing
						_underrideCertMismatch(sslUnderride.trustCACerts, "origin_cert_custom_cas","origin_missing_trust_ca_certs_from_underride.html", feature);
				
						// check whether any match-hostnames values are missing
						var underrideMatchHostnames = PropertyManager.Utilities.splitAndUnescapeUnderrideMatchHostnames(sslUnderride.matchHostnames);
						var missingUnderrideMatchHostnames = [];
						for (var i=0; i<underrideMatchHostnames.length; i++){
							var underrideMatchHostname = underrideMatchHostnames[i];
							// map variable syntax from Ghost to PM
							if (underrideMatchHostname === AK_FORWARD_HOST_HEADER_GHOST){
								underrideMatchHostname = AK_FORWARD_HOST_HEADER_PM;
							}
							if (feature.options.origin_cert_valid_cn_other == null || 
								!_.contains(feature.options.origin_cert_valid_cn_other, underrideMatchHostname)
							){
								missingUnderrideMatchHostnames.push(underrideMatchHostname);
							}
						}
						if (_.isEmpty(missingUnderrideMatchHostnames)){
							return;
						}
						// If you're using delegate, then we only want to warn the customer
						var severity = "warning";
						// If you're using custom, then you're overriding match-hostnames, so the customer could DOS themselves
						if (feature.options.origin_cert_delegate === "custom"){
							severity = "error";
						}
						this.messages.add({
							node: feature,
							messageType: PropertyManager.ValidationMessages.Types.generic_behavior_issue,
							messageId: "origin_valid_cn_missing_values_from_underride_"+severity+".html",
							severity: severity,
							attributeName: ["origin_cert", "origin_cert_valid_cn_other"],
							params: [missingUnderrideMatchHostnames.join(", ")]
						});
				
					}
				
			},
			'1.4' : {
				
					upgrade: function(currentBehavior) {
						var newBehavior = JSON.parse(JSON.stringify(currentBehavior));
						newBehavior.version = "1.4";
						var behaviorOpts = newBehavior.options;
				
						var underride = this.property.sslUnderride;
						if (_.contains(["customer", "elb_origin_group"], behaviorOpts.type) && this.property.rules.options.is_secure && underride != null && behaviorOpts.origin_cert_delegate !== "warn"){
							behaviorOpts.origin_cert_delegate = "custom";
				
							var _smartUnionOfCerts = function(certs_a, certs_b){
								return _.uniq(_.union(certs_a, certs_b), false, function(cert){
									return cert.sha1Fingerprint;
								});
							};
				
							// if origin_cert_custom_cas doesn't exist, create it
							behaviorOpts.origin_cert_custom_cas = behaviorOpts.origin_cert_custom_cas || [];
							// add any missing values from underride
							behaviorOpts.origin_cert_custom_cas = _smartUnionOfCerts(behaviorOpts.origin_cert_custom_cas, underride.trustCACerts);
				
							// if origin_cert_custom_certs doesn't exist, create it
							behaviorOpts.origin_cert_custom_certs = behaviorOpts.origin_cert_custom_certs || [];
							// add any missing values from underride
							behaviorOpts.origin_cert_custom_certs = _smartUnionOfCerts(behaviorOpts.origin_cert_custom_certs, underride.trustCerts);
				
							if (currentBehavior.options.origin_cert_delegate === "delegate"){
								behaviorOpts.origin_cert_standard_cas = ["akamai-permissive"];
							} else if (behaviorOpts.origin_cert_standard_cas == null){
								behaviorOpts.origin_cert_standard_cas = [];
							}
				
							var optsUsed = 0;
							if (behaviorOpts.origin_cert_custom_cas.length > 0){
								optsUsed++;
								behaviorOpts.origin_certs_to_honor = "custom_cas";
							}
							if (behaviorOpts.origin_cert_custom_certs.length > 0){
								optsUsed++;
								behaviorOpts.origin_certs_to_honor = "custom_certs";
							}
							if (behaviorOpts.origin_cert_standard_cas.length > 0){
								optsUsed++;
								behaviorOpts.origin_certs_to_honor = "standard_cas";
							}
							if (optsUsed > 1){
								behaviorOpts.origin_certs_to_honor = "combo";
							}
				
							// if origin_cert_valid_cn_other doesn't exist, create it
							behaviorOpts.origin_cert_valid_cn_other = behaviorOpts.origin_cert_valid_cn_other || [];
							var underrideMatchHostnames = PropertyManager.Utilities.splitAndUnescapeUnderrideMatchHostnames(underride.matchHostnames);
							// add any missing values from underride
							behaviorOpts.origin_cert_valid_cn_other = _.union(behaviorOpts.origin_cert_valid_cn_other, underrideMatchHostnames);
						}
				
						// TODO: This should be refactored into a helper function for all behavior upgrade functions
						// This logic is borrowed from updateSingleBehavior in rule_tree.js
						// *** START ***
						var behaviorDef = this._configState._getBehaviorDefinition(newBehavior);
				
						//current behavior options
						var currentBehaviorOptionNames = _.keys(behaviorOpts);
				
						var behaviorOptionExists = function(optionName){
							return _.any(behaviorDef.options, function(behaviorDefOption){
								return behaviorDefOption.name === optionName;
							});
						};
				
						var optionName;
						for( var i = 0; i < currentBehaviorOptionNames.length; i++){
							optionName = currentBehaviorOptionNames[i];
							// if an option name that current exists in the behavior is not found in the new definition,
							// remove it from the behavior.  This ensures that no artifacts from previous versions are left behind
							if (!behaviorOptionExists(optionName)) {
								delete behaviorOpts[optionName];
							}
						}
				
						// This is borrowed from property_version.js
						var self = this;
						var __isOptionVisible = function(optionValues, definition){
							if (definition.visible){
								self.property.root = self.property.rules;
								return PropertyManager.Utilities.evaluateExpression(
									self.property.rules,
									optionValues,
									definition.visible["if"]
								);
							}
							return true;
						};
				
						for (var j = 0; j < behaviorDef.options.length; j++){
							var optionDefinition = behaviorDef.options[j];
							optionName = optionDefinition.name;
				
							var optionValue = behaviorOpts[optionName];
							if(!__isOptionVisible(behaviorOpts, optionDefinition)){
								delete behaviorOpts[optionName];
							}else{
								//check if a default value should be used
								if (optionValue == null && optionDefinition.defaultVal != null) {
									behaviorOpts[optionName] = optionDefinition.defaultVal;
								}
							}
						}
						// *** END ***
				
						this.messages.add({
							messageType : PropertyManager.ValidationMessages.Types.must_upgrade,
							messageid: "1.4.upgrade",
							node : currentBehavior,
							severity : "error",
							"upgrade-to": newBehavior
						});
					},
					validate: function(behavior) {
						if (behavior.options.type === "customer") {
							_.each(this.hostnames, function(hostname, index) {
								var hostnameNode;
								if (behavior.options.hostname === hostname) {
									hostnameNode = {
										name: hostname,
										nodeType: "hostname",
										index: index
									};
									this.messages.add({
										node: behavior,
										//validation engine will validate that this is a valid message type
										messageType: 'generic_behavior_issue',
										messageId: "origin_name_hostname_overlap",
										severity: "warning",
										params: [hostnameNode]
									});
								}
							}, this);
						}
				
						// check that this is not a netstorage origin, and that it's not set to warn mode
						if (this.root.options.is_secure !== true || behavior.options.type === "netstorage" || behavior.options.origin_cert_delegate === "warn")
						{
							return;
						}
				
						// check format of match-hostnames
						var matchHostnames = behavior.options.origin_cert_valid_cn_other;
						var hasWildcardHostname = _.each(matchHostnames, function(matchHostname){
							if (matchHostname.indexOf("*") > -1){
								this.messages.add({
									node: behavior,
									messageType: 'generic_behavior_issue',
									messageId: "origin_valid_cn_wildcard.html",
									severity: "warning",
									params: [matchHostname]
								});
							}
						}, this);
					}
				
			},
			'1.2' : {
				
					validate: function(feature) {
						if (feature.options.type === "customer") {
							_.each(this.hostnames, function(hostname, index) {
								var hostnameNode;
								if (feature.options.hostname === hostname) {
									hostnameNode = {
										name: hostname,
										nodeType: "hostname",
										index: index
									};
									this.messages.add({
										node: feature,
										//validation engine will validate that this is a valid message type
										messageType: 'generic_behavior_issue',
										messageId: "origin_name_hostname_overlap",
										severity: "warning",
										params: [hostnameNode]
									});
								}
							}, this);
						}
					}
				
			},
			'1.1' : {
				
					validate: function(feature) {
						if (feature.options.type === "customer") {
							_.each(this.hostnames, function(hostname, index) {
								var hostnameNode;
								if (feature.options.hostname === hostname) {
									hostnameNode = {
										name: hostname,
										nodeType: "hostname",
										index: index
									};
									this.messages.add({
										node: feature,
										messageType: 'generic_behavior_issue',
										messageId: "origin_name_hostname_overlap",
										severity: "warning",
										params: [hostnameNode]
									});
								}
							}, this);
						}
					}
				
			}
		},
        'conditionalConflictingXmlFromJs': {
            '1.0': {
                conflictingXml: function(feature) {
                    if (feature.options.enabled == true) {
                        return [{
                            severity: "warning",
                            message_id: "validation.custom.messageid.conflicting.xml",
                            tags: [
                                "//assign:variable[name='AKA_PM_CONFLICT' and value='true']"
                            ]
                        }];
                    }
                    return [];
                }
            }
        }
	},
	'products' : {
		'Alta' : {
			'1.0' : {
				
				
					validate: function(product) {
					},
				
					versionUpdate: function(product, other) {
				
					},
				
					upgrade: function(product, other) {
					}
				
			}
		}
	},
    'external_resources' : {
        'exampleUtilityResource' : {
            '1.0': {
                isRequired: function(root, resourceDefinition) {
                    return root.options.is_secure;
                }
            }
        }
    }
});

return PropertyManager.CatalogJS;

// end file wrapping function
}));
